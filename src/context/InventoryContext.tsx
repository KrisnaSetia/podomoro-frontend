import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useCatalog } from '@/src/context/CatalogContext';
import { useSettings } from '@/src/context/SettingsContext';
import { DEMO_STORE_ID } from '@/src/data/accounts';
import {
  buildNormalizedVariantStockMap,
  getEffectiveBaseCostForVariant,
  getUniqueVariantNames,
  recomputeTotalStockByBranch,
} from '@/src/domain/inventoryMath';
import {
  getReceiveUnitsForProduct,
  roundCostPrecision,
} from '@/src/domain/unitConversion';
import {
  inventoryService,
  type OpnameAdjustmentInput,
  type ReceiveStockPayload,
} from '@/src/services/inventoryService';
import type { BranchId } from '@/src/types/auth';
import type {
  MarginWarningItem,
  Product,
  StockMovement,
  StockMovementType,
  StockTransfer,
} from '@/src/types/pos';
import { formatCurrentTimestamp } from '@/src/utils/posHelpers';
import {
  readLocalJson,
  WORKSPACE_STORAGE_KEYS,
  writeLocalJson,
} from '@/src/utils/workspaceStorage';

interface InventoryStoreSlice {
  stockMovements: StockMovement[];
  stockTransfers: StockTransfer[];
}

const EMPTY_INVENTORY_SLICE: InventoryStoreSlice = {
  stockMovements: [],
  stockTransfers: [],
};

export interface InventoryContextValue {
  stockMovements: StockMovement[];
  stockTransfers: StockTransfer[];
  appendStockMovements: (movements: StockMovement[]) => void;
  appendStockTransfers: (transfers: StockTransfer[]) => void;
  markTransfersRefundedByTransaction: (
    transactionId: string,
    targets?: { productId: string; variantName?: string }[]
  ) => void;
  recordInitialStockSaldoAwal: (product: Product, actorName?: string) => void;
  receiveGoods: (payload: ReceiveStockPayload) => {
    nextBaseCost: number;
    activatedPendingCost: boolean;
    marginWarnings: MarginWarningItem[];
    productId: string;
  } | null;
  submitStockOpname: (
    branchId: BranchId,
    adjustments: OpnameAdjustmentInput[],
    actorName: string,
    movementType?: Extract<StockMovementType, 'opname' | 'saldo_awal'>
  ) => number;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

export function InventoryProvider({ children }: { children: ReactNode }) {
  const { activeStoreId } = useSettings();
  const { products, setProducts } = useCatalog();

  const [byStore, setByStore] = useState<Record<string, InventoryStoreSlice>>(
    () => {
      const demoSlice: InventoryStoreSlice = {
        stockMovements: inventoryService.getInitialStockMovements(),
        stockTransfers: inventoryService.getInitialTransfers(),
      };
      const saved = readLocalJson<Record<string, InventoryStoreSlice>>(
        WORKSPACE_STORAGE_KEYS.INVENTORY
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
    writeLocalJson(WORKSPACE_STORAGE_KEYS.INVENTORY, byStore);
  }, [byStore]);

  const currentSlice = byStore[activeStoreId] ?? EMPTY_INVENTORY_SLICE;
  const { stockMovements, stockTransfers } = currentSlice;

  const updateCurrentSlice = useCallback(
    (updater: (slice: InventoryStoreSlice) => InventoryStoreSlice) => {
      setByStore((prev) => {
        const base = prev[activeStoreId] ?? EMPTY_INVENTORY_SLICE;
        return {
          ...prev,
          [activeStoreId]: updater(base),
        };
      });
    },
    [activeStoreId]
  );

  const appendStockMovements = useCallback(
    (movements: StockMovement[]) => {
      if (movements.length === 0) return;
      updateCurrentSlice((slice) => ({
        ...slice,
        stockMovements: [...movements, ...slice.stockMovements],
      }));
    },
    [updateCurrentSlice]
  );

  const appendStockTransfers = useCallback(
    (transfers: StockTransfer[]) => {
      if (transfers.length === 0) return;
      updateCurrentSlice((slice) => ({
        ...slice,
        stockTransfers: [...transfers, ...slice.stockTransfers],
      }));
    },
    [updateCurrentSlice]
  );

  const markTransfersRefundedByTransaction = useCallback(
    (
      transactionId: string,
      targets?: { productId: string; variantName?: string }[]
    ) => {
      updateCurrentSlice((slice) => ({
        ...slice,
        stockTransfers: slice.stockTransfers.map((trf) => {
          if (trf.transactionId !== transactionId) return trf;
          if (targets && targets.length > 0) {
            const matched = targets.some(
              (t) =>
                t.productId === trf.productId &&
                (!t.variantName ||
                  !trf.variantName ||
                  t.variantName.toLowerCase() === trf.variantName.toLowerCase())
            );
            if (!matched) return trf;
          }
          if (trf.status === 'REFUND') return trf;
          return {
            ...trf,
            status: 'REFUND',
            note: 'Nota diretur/void di POS — stok layak jual tetap disimpan di cabang penerima',
          };
        }),
      }));
    },
    [updateCurrentSlice]
  );

  const recordInitialStockSaldoAwal = useCallback(
    (product: Product, actorName = 'Admin Pusat') => {
      const timestamp = formatCurrentTimestamp();
      const initMovements: StockMovement[] = [];
      const refCode = `INIT-${Date.now().toString().slice(-4)}`;

      if (product.hasVariants && product.variantStockByBranch) {
        Object.entries(product.variantStockByBranch).forEach(
          ([variantName, branchMap]) => {
            Object.entries(branchMap).forEach(([branchId, rawQty]) => {
              const qty = Number(rawQty ?? 0);
              if (qty > 0) {
                initMovements.push({
                  id: `mov-init-${Date.now()}-${variantName}-${branchId}`,
                  createdAt: timestamp,
                  branchId,
                  productId: product.id,
                  productName: `${product.name} - ${variantName}`,
                  variantName,
                  type: 'saldo_awal',
                  deltaBase: qty,
                  balanceAfterBase: qty,
                  reference: refCode,
                  actorName,
                  note: `Saldo awal gudang (${variantName}) saat pendaftaran barang`,
                });
              }
            });
          }
        );
      } else {
        Object.entries(product.stockByBranch).forEach(([branchId, rawQty]) => {
          const qty = Number(rawQty ?? 0);
          if (qty > 0) {
            initMovements.push({
              id: `mov-init-${Date.now()}-${branchId}`,
              createdAt: timestamp,
              branchId,
              productId: product.id,
              productName: product.name,
              type: 'saldo_awal',
              deltaBase: qty,
              balanceAfterBase: qty,
              reference: refCode,
              actorName,
              note: 'Saldo awal gudang saat pendaftaran barang',
            });
          }
        });
      }

      if (initMovements.length > 0) {
        updateCurrentSlice((slice) => ({
          ...slice,
          stockMovements: [...initMovements, ...slice.stockMovements],
        }));
      }
    },
    [updateCurrentSlice]
  );

  const receiveGoods = useCallback(
    (payload: ReceiveStockPayload) => {
      const targetProduct = products.find((p) => p.id === payload.productId);
      if (!targetProduct) return null;

      const outcome = inventoryService.computeReceiveGoodsOutcome(
        targetProduct,
        payload
      );
      if (!outcome || outcome.incomingBaseQty <= 0) return null;

      const receiveUnits = getReceiveUnitsForProduct(targetProduct);
      const unit =
        receiveUnits.find((u) => u.id === payload.unitId) ?? receiveUnits[0];
      if (!unit) return null;

      const variantName = payload.variantName?.trim() || undefined;
      let balanceAfterForMovement = 0;

      if (variantName && targetProduct.hasVariants) {
        const normalizedVariantMap = buildNormalizedVariantStockMap(
          targetProduct,
          [payload.branchId]
        );
        const currentVarBranchStock =
          normalizedVariantMap[variantName]?.[payload.branchId] ?? 0;
        const nextVarBranchStock = roundCostPrecision(
          currentVarBranchStock + outcome.incomingBaseQty,
          4
        );
        balanceAfterForMovement = nextVarBranchStock;

        const nextVariantStockByBranch = {
          ...normalizedVariantMap,
          [variantName]: {
            ...(normalizedVariantMap[variantName] ?? {}),
            [payload.branchId]: nextVarBranchStock,
          },
        };
        const nextStockByBranch = recomputeTotalStockByBranch(
          nextVariantStockByBranch,
          [payload.branchId]
        );
        const nextVariantBaseCost = {
          ...(targetProduct.variantBaseCost ?? {}),
          [variantName]: outcome.nextBaseCost,
        };
        const uniqueNames = getUniqueVariantNames(targetProduct);
        const allVariantsHaveCost = uniqueNames.every((v) => {
          const c =
            v === variantName
              ? outcome.nextBaseCost
              : getEffectiveBaseCostForVariant(targetProduct, v);
          return c > 0;
        });

        setProducts((prev) =>
          prev.map((prod) => {
            if (prod.id !== targetProduct.id) return prod;
            return {
              ...prod,
              costStatus: allVariantsHaveCost ? 'set' : prod.costStatus,
              stockByBranch: nextStockByBranch,
              variantStockByBranch: nextVariantStockByBranch,
              variantBaseCost: nextVariantBaseCost,
            };
          })
        );
      } else {
        const nextBranchStock = roundCostPrecision(
          (targetProduct.stockByBranch[payload.branchId] ?? 0) +
            outcome.incomingBaseQty,
          4
        );
        balanceAfterForMovement = nextBranchStock;

        const updatedUnits = targetProduct.units.map((u) => ({
          ...u,
          costPrice: roundCostPrecision(outcome.nextBaseCost * u.conversion, 4),
        }));

        setProducts((prev) =>
          prev.map((prod) => {
            if (prod.id !== targetProduct.id) return prod;
            const nextParentConfig = prod.parentUnitConfig
              ? {
                  ...prod.parentUnitConfig,
                  totalReferenceCost: roundCostPrecision(
                    outcome.nextBaseCost *
                      prod.parentUnitConfig.referenceParentQty *
                      prod.parentUnitConfig.conversionToBase,
                    4
                  ),
                }
              : undefined;
            return {
              ...prod,
              costStatus: 'set',
              parentUnitConfig: nextParentConfig,
              units: updatedUnits,
              stockByBranch: {
                ...prod.stockByBranch,
                [payload.branchId]: nextBranchStock,
              },
            };
          })
        );
      }

      const supplierText = payload.supplierName.trim()
        ? ` dari ${payload.supplierName.trim()}`
        : '';
      const displayName = variantName
        ? `${targetProduct.name} - ${variantName}`
        : targetProduct.name;

      const movement: StockMovement = {
        id: `mov-in-${Date.now()}`,
        createdAt: formatCurrentTimestamp(),
        branchId: payload.branchId,
        productId: targetProduct.id,
        productName: displayName,
        variantName,
        type: 'penerimaan',
        deltaBase: outcome.incomingBaseQty,
        balanceAfterBase: balanceAfterForMovement,
        reference: `RCV-${Date.now().toString().slice(-5)}`,
        actorName: payload.actorName,
        note:
          payload.note ||
          `Terima ${payload.qtyInUnit} ${unit.label}${supplierText} (HPP baru ${outcome.nextBaseCost.toLocaleString('id-ID')})`,
      };

      void inventoryService.receiveGoodsRemote(payload);
      updateCurrentSlice((slice) => ({
        ...slice,
        stockMovements: [movement, ...slice.stockMovements],
      }));

      return {
        nextBaseCost: outcome.nextBaseCost,
        activatedPendingCost: outcome.activatedPendingCost,
        marginWarnings: outcome.marginWarnings,
        productId: targetProduct.id,
      };
    },
    [products, setProducts, updateCurrentSlice]
  );

  const submitStockOpname = useCallback(
    (
      branchId: BranchId,
      adjustments: OpnameAdjustmentInput[],
      actorName: string,
      movementType: Extract<StockMovementType, 'opname' | 'saldo_awal'> = 'opname'
    ): number => {
      const timestamp = formatCurrentTimestamp();
      const movements: StockMovement[] = [];
      let changedCount = 0;

      setProducts((prev) =>
        prev.map((prod) => {
          const adj = adjustments.find((a) => a.productId === prod.id);
          if (!adj) return prod;

          const currentBase = prod.stockByBranch[branchId] ?? 0;
          const nextBase = Math.max(0, roundCostPrecision(adj.actualBaseQty, 4));
          const delta = roundCostPrecision(nextBase - currentBase, 4);
          if (delta === 0) return prod;

          changedCount += 1;
          const refPrefix = movementType === 'saldo_awal' ? 'SALDO' : 'OPN';
          movements.push({
            id: `mov-opn-${Date.now()}-${prod.id}`,
            createdAt: timestamp,
            branchId,
            productId: prod.id,
            productName: prod.name,
            type: movementType,
            deltaBase: delta,
            balanceAfterBase: nextBase,
            reference: `${refPrefix}-${branchId}-${Date.now().toString().slice(-4)}`,
            actorName,
            note: adj.reason,
          });

          return {
            ...prod,
            stockByBranch: {
              ...prod.stockByBranch,
              [branchId]: nextBase,
            },
          };
        })
      );

      if (movements.length > 0) {
        void inventoryService.submitOpnameRemote(
          branchId,
          adjustments,
          actorName,
          movementType
        );
        updateCurrentSlice((slice) => ({
          ...slice,
          stockMovements: [...movements, ...slice.stockMovements],
        }));
      }
      return changedCount;
    },
    [setProducts, updateCurrentSlice]
  );

  return (
    <InventoryContext.Provider
      value={{
        stockMovements,
        stockTransfers,
        appendStockMovements,
        appendStockTransfers,
        markTransfersRefundedByTransaction,
        recordInitialStockSaldoAwal,
        receiveGoods,
        submitStockOpname,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory(): InventoryContextValue {
  const ctx = useContext(InventoryContext);
  if (!ctx) {
    throw new Error('useInventory harus digunakan di dalam InventoryProvider');
  }
  return ctx;
}
