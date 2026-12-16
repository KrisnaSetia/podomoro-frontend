import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useCatalog } from '@/src/context/CatalogContext';
import { useInventory } from '@/src/context/InventoryContext';
import { useSettings } from '@/src/context/SettingsContext';
import { DEMO_STORE_ID } from '@/src/data/accounts';
import {
  buildNormalizedVariantStockMap,
  recomputeTotalStockByBranch,
} from '@/src/domain/inventoryMath';
import { calculateCartTotals } from '@/src/domain/pricingGuard';
import { posService } from '@/src/services/posService';
import type { BranchId } from '@/src/types/auth';
import type {
  AdminReviewFlag,
  CartDiscount,
  CartItem,
  Customer,
  HeldCart,
  PaymentMethod,
  StockMovement,
  StockTransfer,
  Transaction,
} from '@/src/types/pos';
import {
  formatCurrentTimestamp,
  formatRupiah,
  generateReceiptNumber,
  getTodayIsoDate,
} from '@/src/utils/posHelpers';
import {
  readLocalJson,
  WORKSPACE_STORAGE_KEYS,
  writeLocalJson,
} from '@/src/utils/workspaceStorage';

export interface CheckoutPayload {
  branchId: BranchId;
  cartItems: CartItem[];
  selectedCustomer: Customer | null;
  discount: CartDiscount | null;
  editingTransaction: Transaction | null;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  changeAmount: number;
  referenceNumber?: string;
  pinOwnerName: string;
  loggedInCashierName?: string;
  isOffline?: boolean;
}

export interface ReturnVoidPayload {
  transactionId: string;
  selectedItemIds: string[];
  reason: string;
  cashierName: string;
  loggedInCashierName?: string;
  isResellable: boolean;
}

interface SalesStoreSlice {
  transactions: Transaction[];
  heldCarts: HeldCart[];
}

const EMPTY_SALES_SLICE: SalesStoreSlice = {
  transactions: [],
  heldCarts: [],
};

export interface SalesContextValue {
  transactions: Transaction[];
  heldCarts: HeldCart[];
  holdCart: (input: Omit<HeldCart, 'id' | 'heldAt'>) => HeldCart;
  removeHeldCart: (heldId: string) => void;
  completeSale: (payload: CheckoutPayload) => {
    transaction: Transaction;
    bannerLabel?: string;
  };
  processReturnVoid: (payload: ReturnVoidPayload) => {
    isFullVoid: boolean;
    returnedCount: number;
    receiptNumber: string;
    restoredStock: boolean;
  } | null;
}

const SalesContext = createContext<SalesContextValue | null>(null);

export function SalesProvider({ children }: { children: ReactNode }) {
  const { products, setProducts } = useCatalog();
  const {
    stockTransfers,
    appendStockMovements,
    appendStockTransfers,
    markTransfersRefundedByTransaction,
  } = useInventory();
  const {
    activeStoreId,
    activeBranches,
    getBranchInfo,
    maxCustomAmount,
    appendReviewFlags,
  } = useSettings();

  const [byStore, setByStore] = useState<Record<string, SalesStoreSlice>>(
    () => {
      const demoSlice: SalesStoreSlice = {
        transactions: posService.getInitialTransactions(),
        heldCarts: [],
      };
      const saved = readLocalJson<Record<string, SalesStoreSlice>>(
        WORKSPACE_STORAGE_KEYS.SALES
      );
      if (saved && typeof saved === 'object') {
        return {
          ...saved,
          [DEMO_STORE_ID]: saved[DEMO_STORE_ID] ?? demoSlice,
        };
      }
      return { [DEMO_STORE_ID]: demoSlice };
    }
  );

  useEffect(() => {
    writeLocalJson(WORKSPACE_STORAGE_KEYS.SALES, byStore);
  }, [byStore]);

  const currentSlice = byStore[activeStoreId] ?? EMPTY_SALES_SLICE;
  const { transactions, heldCarts } = currentSlice;

  const updateCurrentSlice = useCallback(
    (updater: (slice: SalesStoreSlice) => SalesStoreSlice) => {
      setByStore((prev) => {
        const base = prev[activeStoreId] ?? EMPTY_SALES_SLICE;
        return {
          ...prev,
          [activeStoreId]: updater(base),
        };
      });
    },
    [activeStoreId]
  );

  const holdCart = useCallback(
    (input: Omit<HeldCart, 'id' | 'heldAt'>): HeldCart => {
      const created: HeldCart = {
        ...input,
        id: `held-${Date.now()}`,
        heldAt: formatCurrentTimestamp(),
      };
      updateCurrentSlice((slice) => ({
        ...slice,
        heldCarts: [created, ...slice.heldCarts],
      }));
      return created;
    },
    [updateCurrentSlice]
  );

  const removeHeldCart = useCallback(
    (heldId: string) => {
      updateCurrentSlice((slice) => ({
        ...slice,
        heldCarts: slice.heldCarts.filter((h) => h.id !== heldId),
      }));
    },
    [updateCurrentSlice]
  );

  const completeSale = useCallback(
    (payload: CheckoutPayload) => {
      const {
        branchId,
        cartItems,
        selectedCustomer,
        discount,
        editingTransaction,
        paymentMethod,
        amountPaid,
        changeAmount,
        referenceNumber,
        pinOwnerName,
        isOffline,
      } = payload;

      const totals = calculateCartTotals(cartItems, discount);
      const amountDue = editingTransaction
        ? Math.max(0, totals.total - editingTransaction.total)
        : totals.total;
      const timestamp = formatCurrentTimestamp();
      const transactionId = editingTransaction
        ? editingTransaction.id
        : posService.createTransactionId();
      const receiptNo = editingTransaction
        ? editingTransaction.receiptNumber
        : generateReceiptNumber(transactions.length + 1);

      const itemsToDeduct = cartItems.filter(
        (item) => !item.locked && !item.isCustom && item.productId !== null
      );

      const generatedMovements: StockMovement[] = [];
      const generatedTransfers: StockTransfer[] = [];
      const newFlags: AdminReviewFlag[] = [];
      let transferSeq = stockTransfers.length;
      const activeBranchIds = activeBranches.map((b) => b.id);

      if (itemsToDeduct.length > 0) {
        const nextProducts = products.map((prod) => {
          const deductItems = itemsToDeduct.filter(
            (item) => item.productId === prod.id
          );
          if (deductItems.length === 0) return prod;

          const itemsByVariant = new Map<string, CartItem[]>();
          for (const item of deductItems) {
            const vKey =
              prod.hasVariants && item.variantName
                ? item.variantName.trim()
                : '';
            const list = itemsByVariant.get(vKey) ?? [];
            list.push(item);
            itemsByVariant.set(vKey, list);
          }

          if (prod.hasVariants && Array.from(itemsByVariant.keys()).some(Boolean)) {
            const nextVariantStockByBranch = buildNormalizedVariantStockMap(
              prod,
              activeBranchIds
            );

            for (const [vName, vItems] of itemsByVariant.entries()) {
              const targetVariantKey =
                vName || Object.keys(nextVariantStockByBranch)[0] || '';
              if (!targetVariantKey) continue;

              const vBranchMap = {
                ...(nextVariantStockByBranch[targetVariantKey] ?? {}),
              };
              const displayName = vName
                ? `${prod.name} - ${vName}`
                : prod.name;

              for (const item of vItems) {
                const req = item.transferRequest;
                if (
                  !req ||
                  req.requestedBaseUnits <= 0 ||
                  req.fromBranchId === branchId
                ) {
                  continue;
                }

                const sourceBefore = vBranchMap[req.fromBranchId] ?? 0;
                const actualMovedBase = Math.min(
                  sourceBefore,
                  Math.round(req.requestedBaseUnits)
                );
                if (actualMovedBase <= 0) continue;

                const sourceAfter = Math.max(0, sourceBefore - actualMovedBase);
                const destBefore = vBranchMap[branchId] ?? 0;
                const destAfter = destBefore + actualMovedBase;

                vBranchMap[req.fromBranchId] = sourceAfter;
                vBranchMap[branchId] = destAfter;

                transferSeq += 1;
                const transferCode = `TRF-${getTodayIsoDate().replace(/-/g, '')}-${String(
                  transferSeq
                ).padStart(2, '0')}`;

                const destInfo = getBranchInfo(branchId);
                const srcInfo = getBranchInfo(req.fromBranchId);

                generatedMovements.push(
                  {
                    id: `mov-trf-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    createdAt: timestamp,
                    branchId: req.fromBranchId,
                    productId: prod.id,
                    productName: displayName,
                    variantName: vName || undefined,
                    type: 'transfer_keluar',
                    deltaBase: -actualMovedBase,
                    balanceAfterBase: sourceAfter,
                    reference: transferCode,
                    actorName: pinOwnerName,
                    note: `Transfer otomatis POS ke ${destInfo.shortCode} untuk nota ${receiptNo} (${req.requestedQty} ${req.unitLabel})`,
                  },
                  {
                    id: `mov-trf-in-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    createdAt: timestamp,
                    branchId,
                    productId: prod.id,
                    productName: displayName,
                    variantName: vName || undefined,
                    type: 'transfer_masuk',
                    deltaBase: actualMovedBase,
                    balanceAfterBase: destAfter,
                    reference: transferCode,
                    actorName: pinOwnerName,
                    note: `Terima otomatis POS dari ${srcInfo.shortCode} untuk nota ${receiptNo} (${req.requestedQty} ${req.unitLabel})`,
                  }
                );

                generatedTransfers.push({
                  id: `trf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  transferCode,
                  transactionId,
                  receiptNumber: receiptNo,
                  createdAt: timestamp,
                  fromBranchId: req.fromBranchId,
                  fromBranchName: srcInfo.name,
                  toBranchId: branchId,
                  toBranchName: destInfo.name,
                  productId: prod.id,
                  productName: displayName,
                  variantName: vName || undefined,
                  unitId: item.unitId,
                  unitLabel: req.unitLabel,
                  unitConversion: item.baseUnitsPerQty,
                  qty: req.requestedQty,
                  totalBaseUnits: actualMovedBase,
                  status: 'BERHASIL',
                  requestedBy: pinOwnerName,
                  loggedInSenderName: payload.loggedInCashierName ?? pinOwnerName,
                  note: `Permintaan otomatis POS saat checkout nota ${receiptNo}`,
                });
              }

              const totalDeduct = vItems.reduce(
                (sum, item) => sum + Math.round(item.qty * item.baseUnitsPerQty),
                0
              );
              if (totalDeduct > 0) {
                const currentStockAfterTransfer = vBranchMap[branchId] ?? 0;
                const nextStock = Math.max(
                  0,
                  currentStockAfterTransfer - totalDeduct
                );

                if (isOffline && totalDeduct > currentStockAfterTransfer) {
                  newFlags.push({
                    id: `rev-stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    createdAt: timestamp,
                    branchId,
                    category: 'offline_stock_shortage',
                    title: `Transaksi Offline Melebihi Stok (${displayName})`,
                    detail: `Nota ${receiptNo} menjual ${totalDeduct.toLocaleString('id-ID')} satuan dasar saat stok cabang ${currentStockAfterTransfer.toLocaleString('id-ID')}.`,
                    actorName: pinOwnerName,
                    reference: receiptNo,
                    resolved: false,
                  });
                }

                vBranchMap[branchId] = nextStock;

                generatedMovements.push({
                  id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  createdAt: timestamp,
                  branchId,
                  productId: prod.id,
                  productName: displayName,
                  variantName: vName || undefined,
                  type: 'penjualan',
                  deltaBase: -totalDeduct,
                  balanceAfterBase: nextStock,
                  reference: receiptNo,
                  actorName: pinOwnerName,
                  note: editingTransaction
                    ? `Tambahan Revisi Nota (${vItems.map((d) => `${d.qty} ${d.unitLabel}`).join(', ')})`
                    : `Penjualan (${vItems.map((d) => `${d.qty} ${d.unitLabel}`).join(', ')})`,
                });
              }

              nextVariantStockByBranch[targetVariantKey] = vBranchMap;
            }

            return {
              ...prod,
              soldCount: (prod.soldCount ?? 0) + deductItems.length,
              variantStockByBranch: nextVariantStockByBranch,
              stockByBranch: recomputeTotalStockByBranch(
                nextVariantStockByBranch,
                activeBranchIds
              ),
            };
          }

          const nextStockByBranch = { ...prod.stockByBranch };

          // 1. Proses permintaan transfer otomatis antar-cabang (bila ada) sebelum pemotongan penjualan
          for (const item of deductItems) {
            const req = item.transferRequest;
            if (
              !req ||
              req.requestedBaseUnits <= 0 ||
              req.fromBranchId === branchId
            ) {
              continue;
            }

            const sourceBefore = nextStockByBranch[req.fromBranchId] ?? 0;
            const actualMovedBase = Math.min(
              sourceBefore,
              Math.round(req.requestedBaseUnits)
            );
            if (actualMovedBase <= 0) continue;

            const sourceAfter = Math.max(0, sourceBefore - actualMovedBase);
            const destBefore = nextStockByBranch[branchId] ?? 0;
            const destAfter = destBefore + actualMovedBase;

            nextStockByBranch[req.fromBranchId] = sourceAfter;
            nextStockByBranch[branchId] = destAfter;

            transferSeq += 1;
            const transferCode = `TRF-${getTodayIsoDate().replace(/-/g, '')}-${String(
              transferSeq
            ).padStart(2, '0')}`;

            const destInfo = getBranchInfo(branchId);
            const srcInfo = getBranchInfo(req.fromBranchId);

            generatedMovements.push(
              {
                id: `mov-trf-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                createdAt: timestamp,
                branchId: req.fromBranchId,
                productId: prod.id,
                productName: prod.name,
                type: 'transfer_keluar',
                deltaBase: -actualMovedBase,
                balanceAfterBase: sourceAfter,
                reference: transferCode,
                actorName: pinOwnerName,
                note: `Transfer otomatis POS ke ${destInfo.shortCode} untuk nota ${receiptNo} (${req.requestedQty} ${req.unitLabel})`,
              },
              {
                id: `mov-trf-in-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                createdAt: timestamp,
                branchId,
                productId: prod.id,
                productName: prod.name,
                type: 'transfer_masuk',
                deltaBase: actualMovedBase,
                balanceAfterBase: destAfter,
                reference: transferCode,
                actorName: pinOwnerName,
                note: `Terima otomatis POS dari ${srcInfo.shortCode} untuk nota ${receiptNo} (${req.requestedQty} ${req.unitLabel})`,
              }
            );

            generatedTransfers.push({
              id: `trf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              transferCode,
              transactionId,
              receiptNumber: receiptNo,
              createdAt: timestamp,
              fromBranchId: req.fromBranchId,
              fromBranchName: srcInfo.name,
              toBranchId: branchId,
              toBranchName: destInfo.name,
              productId: prod.id,
              productName: prod.name,
              unitId: item.unitId,
              unitLabel: req.unitLabel,
              unitConversion: item.baseUnitsPerQty,
              qty: req.requestedQty,
              totalBaseUnits: actualMovedBase,
              status: 'BERHASIL',
              requestedBy: pinOwnerName,
              loggedInSenderName: payload.loggedInCashierName ?? pinOwnerName,
              note: `Permintaan otomatis POS saat checkout nota ${receiptNo}`,
            });
          }

          // 2. Potong stok penjualan di cabang aktif setelah penambahan transfer_masuk
          const totalDeduct = deductItems.reduce(
            (sum, item) => sum + Math.round(item.qty * item.baseUnitsPerQty),
            0
          );
          if (totalDeduct <= 0) {
            return {
              ...prod,
              stockByBranch: nextStockByBranch,
            };
          }

          const currentStockAfterTransfer = nextStockByBranch[branchId] ?? 0;
          const nextStock = Math.max(
            0,
            currentStockAfterTransfer - totalDeduct
          );

          if (isOffline && totalDeduct > currentStockAfterTransfer) {
            newFlags.push({
              id: `rev-stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              createdAt: timestamp,
              branchId,
              category: 'offline_stock_shortage',
              title: `Transaksi Offline Melebihi Stok (${prod.name})`,
              detail: `Nota ${receiptNo} menjual ${totalDeduct.toLocaleString('id-ID')} satuan dasar saat stok cabang ${currentStockAfterTransfer.toLocaleString('id-ID')}.`,
              actorName: pinOwnerName,
              reference: receiptNo,
              resolved: false,
            });
          }

          nextStockByBranch[branchId] = nextStock;

          generatedMovements.push({
            id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            createdAt: timestamp,
            branchId,
            productId: prod.id,
            productName: prod.name,
            type: 'penjualan',
            deltaBase: -totalDeduct,
            balanceAfterBase: nextStock,
            reference: receiptNo,
            actorName: pinOwnerName,
            note: editingTransaction
              ? `Tambahan Revisi Nota (${deductItems.map((d) => `${d.qty} ${d.unitLabel}`).join(', ')})`
              : `Penjualan (${deductItems.map((d) => `${d.qty} ${d.unitLabel}`).join(', ')})`,
          });

          return {
            ...prod,
            soldCount: (prod.soldCount ?? 0) + deductItems.length,
            stockByBranch: nextStockByBranch,
          };
        });

        setProducts(nextProducts);
        appendStockMovements(generatedMovements);
        appendStockTransfers(generatedTransfers);
      }

      const overLimitCustoms = cartItems.filter(
        (i) => !i.locked && i.offlineCustomOverLimit
      );
      for (const item of overLimitCustoms) {
        newFlags.push({
          id: `rev-cst-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          createdAt: timestamp,
          branchId,
          category: 'offline_custom_limit',
          title: `Custom Amount Offline > Batas (${formatRupiah(item.unitPrice)})`,
          detail: `Nota ${receiptNo} — "${item.name}" melebihi batas maksimal ${formatRupiah(maxCustomAmount)}.`,
          actorName: pinOwnerName,
          reference: receiptNo,
          resolved: false,
        });
      }

      if (newFlags.length > 0) {
        appendReviewFlags(newFlags);
      }

      if (editingTransaction) {
        const nextRevision = editingTransaction.revisionCount + 1;
        const netPreviouslyPaid = Math.max(0, editingTransaction.total);
        const netAdditionalPaid = Math.max(0, amountPaid - changeAmount);

        const updatedTrx: Transaction = {
          ...editingTransaction,
          branchName: getBranchInfo(editingTransaction.branchId).name,
          createdAt: timestamp,
          cashierName: pinOwnerName,
          loggedInCashierName: payload.loggedInCashierName ?? pinOwnerName,
          customer: selectedCustomer,
          items: cartItems.map((item) => ({ ...item, locked: false })),
          subtotal: totals.subtotal,
          discountAmount: totals.discountAmount,
          discountLabel: discount?.label,
          totalSavings: totals.totalSavings,
          total: totals.total,
          paymentMethod,
          amountPaid: netPreviouslyPaid + netAdditionalPaid,
          changeAmount,
          referenceNumber: referenceNumber ?? editingTransaction.referenceNumber,
          revisionCount: nextRevision,
          revisionPreviousTotal: editingTransaction.total,
          revisionAdditionalDue: amountDue,
          revisionAdditionalPaid: amountPaid,
          status: 'lunas',
        };

        updateCurrentSlice((slice) => ({
          ...slice,
          transactions: slice.transactions.map((t) =>
            t.id === updatedTrx.id ? updatedTrx : t
          ),
        }));

        return {
          transaction: updatedTrx,
          bannerLabel: `REVISI KE-${nextRevision}`,
        };
      }

      const newTrx: Transaction = {
        id: transactionId,
        receiptNumber: receiptNo,
        branchId,
        branchName: getBranchInfo(branchId).name,
        createdAt: timestamp,
        dateIso: getTodayIsoDate(),
        dateBucket: 'today',
        cashierName: pinOwnerName,
        loggedInCashierName: payload.loggedInCashierName ?? pinOwnerName,
        customer: selectedCustomer,
        items: cartItems.map((item) => ({ ...item, locked: false })),
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        discountLabel: discount?.label,
        totalSavings: totals.totalSavings,
        total: totals.total,
        paymentMethod,
        amountPaid,
        changeAmount,
        referenceNumber,
        revisionCount: 1,
        status: 'lunas',
        offlineCreatedAt: isOffline ? new Date().toISOString() : undefined,
        syncedAt: isOffline ? null : new Date().toISOString(),
      };

      void posService.submitTransaction(newTrx, !isOffline);
      updateCurrentSlice((slice) => ({
        ...slice,
        transactions: [newTrx, ...slice.transactions],
      }));
      return { transaction: newTrx };
    },
    [
      transactions.length,
      stockTransfers.length,
      products,
      activeBranches,
      setProducts,
      appendStockMovements,
      appendStockTransfers,
      getBranchInfo,
      maxCustomAmount,
      appendReviewFlags,
      updateCurrentSlice,
    ]
  );

  const processReturnVoid = useCallback(
    (payload: ReturnVoidPayload) => {
      const targetTrx = transactions.find((t) => t.id === payload.transactionId);
      if (!targetTrx) return null;

      const activeItemsBefore = targetTrx.items.filter(
        (item) => !item.returnedQty
      );
      const returnedItems = activeItemsBefore.filter((item) =>
        payload.selectedItemIds.includes(item.id)
      );
      if (returnedItems.length === 0) return null;

      const timestamp = formatCurrentTimestamp();
      const restoreMovements: StockMovement[] = [];

      // Stok layak jual kembali SELALU dikembalikan ke cabang aktif (cabang penerima), bukan cabang asal
      if (payload.isResellable) {
        const activeBranchIds = activeBranches.map((b) => b.id);
        const nextProducts = products.map((prod) => {
          const matchingReturned = returnedItems.filter(
            (item) => item.productId === prod.id && !item.isCustom
          );
          if (matchingReturned.length === 0) return prod;

          if (
            prod.hasVariants &&
            matchingReturned.some((item) => Boolean(item.variantName))
          ) {
            const nextVariantStockByBranch = buildNormalizedVariantStockMap(
              prod,
              activeBranchIds
            );
            const restoreByVariant = new Map<string, number>();
            for (const item of matchingReturned) {
              const vName = item.variantName?.trim() || '';
              const base = Math.round(item.qty * item.baseUnitsPerQty);
              if (base > 0) {
                restoreByVariant.set(
                  vName,
                  (restoreByVariant.get(vName) ?? 0) + base
                );
              }
            }

            for (const [vName, restoreBase] of restoreByVariant.entries()) {
              const targetKey =
                vName || Object.keys(nextVariantStockByBranch)[0] || '';
              if (!targetKey || restoreBase <= 0) continue;

              const vBranchMap = {
                ...(nextVariantStockByBranch[targetKey] ?? {}),
              };
              const nextStock =
                (vBranchMap[targetTrx.branchId] ?? 0) + restoreBase;
              vBranchMap[targetTrx.branchId] = nextStock;
              nextVariantStockByBranch[targetKey] = vBranchMap;

              restoreMovements.push({
                id: `mov-ret-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                createdAt: timestamp,
                branchId: targetTrx.branchId,
                productId: prod.id,
                productName: vName ? `${prod.name} - ${vName}` : prod.name,
                variantName: vName || undefined,
                type: 'retur',
                deltaBase: restoreBase,
                balanceAfterBase: nextStock,
                reference: targetTrx.receiptNumber,
                actorName: payload.cashierName,
                note: `Retur layak jual: ${payload.reason}`,
              });
            }

            return {
              ...prod,
              variantStockByBranch: nextVariantStockByBranch,
              stockByBranch: recomputeTotalStockByBranch(
                nextVariantStockByBranch,
                activeBranchIds
              ),
            };
          }

          const restoreBase = matchingReturned.reduce(
            (sum, item) => sum + Math.round(item.qty * item.baseUnitsPerQty),
            0
          );
          if (restoreBase <= 0) return prod;

          const nextStock =
            (prod.stockByBranch[targetTrx.branchId] ?? 0) + restoreBase;
          restoreMovements.push({
            id: `mov-ret-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            createdAt: timestamp,
            branchId: targetTrx.branchId,
            productId: prod.id,
            productName: prod.name,
            type: 'retur',
            deltaBase: restoreBase,
            balanceAfterBase: nextStock,
            reference: targetTrx.receiptNumber,
            actorName: payload.cashierName,
            note: `Retur layak jual: ${payload.reason}`,
          });

          return {
            ...prod,
            stockByBranch: {
              ...prod.stockByBranch,
              [targetTrx.branchId]: nextStock,
            },
          };
        });

        setProducts(nextProducts);
        appendStockMovements(restoreMovements);
      }

      const activeSubtotalBefore = activeItemsBefore.reduce(
        (sum, item) => sum + Math.round(item.qty * item.unitPrice),
        0
      );
      const returnedRawSubtotal = returnedItems.reduce(
        (sum, item) => sum + Math.round(item.qty * item.unitPrice),
        0
      );

      const updatedItems = targetTrx.items.map((item) =>
        payload.selectedItemIds.includes(item.id)
          ? { ...item, returnedQty: item.qty }
          : item
      );

      const allReturned = updatedItems.every((item) =>
        Boolean(item.returnedQty)
      );

      const returnedTargets = returnedItems
        .filter((i) => i.productId !== null)
        .map((i) => ({
          productId: i.productId as string,
          variantName: i.variantName,
        }));
      markTransfersRefundedByTransaction(
        targetTrx.id,
        allReturned ? undefined : returnedTargets
      );

      const proportionalDiscountReturned = allReturned
        ? targetTrx.discountAmount
        : activeSubtotalBefore > 0
        ? Math.round(
            (returnedRawSubtotal / activeSubtotalBefore) *
              targetTrx.discountAmount
          )
        : 0;

      const netRefundAmount = allReturned
        ? targetTrx.total
        : Math.max(0, returnedRawSubtotal - proportionalDiscountReturned);

      const nextSubtotal = allReturned
        ? 0
        : Math.max(0, targetTrx.subtotal - returnedRawSubtotal);
      const nextDiscountAmount = allReturned
        ? 0
        : Math.max(0, targetTrx.discountAmount - proportionalDiscountReturned);
      const nextTotal = allReturned
        ? 0
        : Math.max(0, nextSubtotal - nextDiscountAmount);

      const returnRecord = {
        id: `ret-${Date.now()}`,
        createdAt: timestamp,
        reason: payload.reason,
        cashierName: payload.cashierName,
        loggedInCashierName: payload.loggedInCashierName ?? payload.cashierName,
        itemNames: returnedItems.map((i) => i.name),
        refundAmount: netRefundAmount,
        isFullVoid: allReturned,
        isResellable: payload.isResellable,
      };

      updateCurrentSlice((slice) => ({
        ...slice,
        transactions: slice.transactions.map((trx) => {
          if (trx.id !== targetTrx.id) return trx;
          return {
            ...trx,
            items: updatedItems,
            subtotal: nextSubtotal,
            discountAmount: nextDiscountAmount,
            total: nextTotal,
            status: allReturned ? 'void' : 'retur_sebagian',
            returns: [returnRecord, ...(trx.returns ?? [])],
          };
        }),
      }));

      return {
        isFullVoid: allReturned,
        returnedCount: returnedItems.length,
        receiptNumber: targetTrx.receiptNumber,
        restoredStock: payload.isResellable,
      };
    },
    [
      transactions,
      products,
      activeBranches,
      setProducts,
      appendStockMovements,
      markTransfersRefundedByTransaction,
      updateCurrentSlice,
    ]
  );

  return (
    <SalesContext.Provider
      value={{
        transactions,
        heldCarts,
        holdCart,
        removeHeldCart,
        completeSale,
        processReturnVoid,
      }}
    >
      {children}
    </SalesContext.Provider>
  );
}

export function useSales(): SalesContextValue {
  const ctx = useContext(SalesContext);
  if (!ctx) {
    throw new Error('useSales harus digunakan di dalam SalesProvider');
  }
  return ctx;
}
