import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { useCatalog } from '@/src/context/CatalogContext';
import { useInventory } from '@/src/context/InventoryContext';
import { useSettings } from '@/src/context/SettingsContext';
import { getBranchById } from '@/src/data/accounts';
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
  Transaction,
} from '@/src/types/pos';
import {
  formatCurrentTimestamp,
  formatRupiah,
  generateReceiptNumber,
  getTodayIsoDate,
} from '@/src/utils/posHelpers';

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
  const { setProducts } = useCatalog();
  const { appendStockMovements } = useInventory();
  const { maxCustomAmount, appendReviewFlags } = useSettings();

  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    posService.getInitialTransactions()
  );
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);

  const holdCart = useCallback(
    (input: Omit<HeldCart, 'id' | 'heldAt'>): HeldCart => {
      const created: HeldCart = {
        ...input,
        id: `held-${Date.now()}`,
        heldAt: formatCurrentTimestamp(),
      };
      setHeldCarts((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const removeHeldCart = useCallback((heldId: string) => {
    setHeldCarts((prev) => prev.filter((h) => h.id !== heldId));
  }, []);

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
      const receiptNo = editingTransaction
        ? editingTransaction.receiptNumber
        : generateReceiptNumber(transactions.length + 1);

      const itemsToDeduct = cartItems.filter(
        (item) => !item.locked && !item.isCustom && item.productId !== null
      );

      const generatedMovements: StockMovement[] = [];
      const newFlags: AdminReviewFlag[] = [];

      if (itemsToDeduct.length > 0) {
        setProducts((prevProducts) =>
          prevProducts.map((prod) => {
            const deductItems = itemsToDeduct.filter(
              (item) => item.productId === prod.id
            );
            const totalDeduct = deductItems.reduce(
              (sum, item) => sum + Math.round(item.qty * item.baseUnitsPerQty),
              0
            );
            if (totalDeduct <= 0) return prod;

            const currentStock = prod.stockByBranch[branchId] ?? 0;
            const nextStock = Math.max(0, currentStock - totalDeduct);

            if (isOffline && totalDeduct > currentStock) {
              newFlags.push({
                id: `rev-stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                createdAt: timestamp,
                branchId,
                category: 'offline_stock_shortage',
                title: `Transaksi Offline Melebihi Stok (${prod.name})`,
                detail: `Nota ${receiptNo} menjual ${totalDeduct.toLocaleString('id-ID')} satuan dasar saat stok cabang ${currentStock.toLocaleString('id-ID')}.`,
                actorName: pinOwnerName,
                reference: receiptNo,
                resolved: false,
              });
            }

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
              stockByBranch: {
                ...prod.stockByBranch,
                [branchId]: nextStock,
              },
            };
          })
        );

        appendStockMovements(generatedMovements);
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
          branchName: getBranchById(editingTransaction.branchId).name,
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

        setTransactions((prev) =>
          prev.map((t) => (t.id === updatedTrx.id ? updatedTrx : t))
        );

        return {
          transaction: updatedTrx,
          bannerLabel: `REVISI KE-${nextRevision}`,
        };
      }

      const newTrx: Transaction = {
        id: posService.createTransactionId(),
        receiptNumber: receiptNo,
        branchId,
        branchName: getBranchById(branchId).name,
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
      setTransactions((prev) => [newTrx, ...prev]);
      return { transaction: newTrx };
    },
    [
      transactions.length,
      setProducts,
      appendStockMovements,
      maxCustomAmount,
      appendReviewFlags,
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

      if (payload.isResellable) {
        setProducts((prevProducts) =>
          prevProducts.map((prod) => {
            const restoreBase = returnedItems
              .filter((item) => item.productId === prod.id && !item.isCustom)
              .reduce(
                (sum, item) =>
                  sum + Math.round(item.qty * item.baseUnitsPerQty),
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
          })
        );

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

      setTransactions((prev) =>
        prev.map((trx) => {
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
        })
      );

      return {
        isFullVoid: allReturned,
        returnedCount: returnedItems.length,
        receiptNumber: targetTrx.receiptNumber,
        restoredStock: payload.isResellable,
      };
    },
    [transactions, setProducts, appendStockMovements]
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
