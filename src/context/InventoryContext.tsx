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
    productIds?: string[]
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
    (transactionId: string, productIds?: string[]) => {
      const targetProducts = productIds ? new Set(productIds) : null;
      updateCurrentSlice((slice) => ({
        ...slice,
        stockTransfers: slice.stockTransfers.map((trf) => {
          if (trf.transactionId !== transactionId) return trf;
          if (targetProducts && !targetProducts.has(trf.productId)) return trf;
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
            reference: `INIT-${Date.now().toString().slice(-4)}`,
            actorName,
            note: 'Saldo awal gudang saat pendaftaran barang',
          });
        }
      });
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

      const nextBranchStock = roundCostPrecision(
        (targetProduct.stockByBranch[payload.branchId] ?? 0) +
          outcome.incomingBaseQty,
        4
      );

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

      const movement: StockMovement = {
        id: `mov-in-${Date.now()}`,
        createdAt: formatCurrentTimestamp(),
        branchId: payload.branchId,
        productId: targetProduct.id,
        productName: targetProduct.name,
        type: 'penerimaan',
        deltaBase: outcome.incomingBaseQty,
        balanceAfterBase: nextBranchStock,
        reference: `RCV-${Date.now().toString().slice(-5)}`,
        actorName: payload.actorName,
        note:
          payload.note ||
          `Terima ${payload.qtyInUnit} ${unit.label} dari ${payload.supplierName} (HPP baru ${outcome.nextBaseCost.toLocaleString('id-ID')})`,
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
