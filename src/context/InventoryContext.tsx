import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { useCatalog } from '@/src/context/CatalogContext';
import { useSettings } from '@/src/context/SettingsContext';
import { getBranchById } from '@/src/data/accounts';
import {
  getReceiveUnitsForProduct,
  roundCostPrecision,
} from '@/src/domain/unitConversion';
import {
  inventoryService,
  type CreateTransferPayload,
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

export interface InventoryContextValue {
  stockMovements: StockMovement[];
  stockTransfers: StockTransfer[];
  appendStockMovements: (movements: StockMovement[]) => void;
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
  createAndShipTransfer: (
    payload: CreateTransferPayload
  ) => { ok: boolean; error?: string; transfer?: StockTransfer };
  receiveTransfer: (
    transferId: string,
    actorName: string,
    receivedQtyInUnit?: number,
    loggedInActorName?: string
  ) => { ok: boolean; shortageQty?: number; error?: string };
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

export function InventoryProvider({ children }: { children: ReactNode }) {
  const { products, setProducts } = useCatalog();
  const { addReviewFlag } = useSettings();

  const [stockMovements, setStockMovements] = useState<StockMovement[]>(() =>
    inventoryService.getInitialStockMovements()
  );
  const [stockTransfers, setStockTransfers] = useState<StockTransfer[]>(() =>
    inventoryService.getInitialTransfers()
  );

  const appendStockMovements = useCallback((movements: StockMovement[]) => {
    if (movements.length === 0) return;
    setStockMovements((prev) => [...movements, ...prev]);
  }, []);

  const recordInitialStockSaldoAwal = useCallback(
    (product: Product, actorName = 'Admin Pusat') => {
      const timestamp = formatCurrentTimestamp();
      const initMovements: StockMovement[] = [];
      (['C1', 'C2', 'C3'] as BranchId[]).forEach((branchId) => {
        const qty = product.stockByBranch[branchId] ?? 0;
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
        setStockMovements((prev) => [...initMovements, ...prev]);
      }
    },
    []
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
      setStockMovements((prev) => [movement, ...prev]);

      return {
        nextBaseCost: outcome.nextBaseCost,
        activatedPendingCost: outcome.activatedPendingCost,
        marginWarnings: outcome.marginWarnings,
        productId: targetProduct.id,
      };
    },
    [products, setProducts]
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
        setStockMovements((prev) => [...movements, ...prev]);
      }
      return changedCount;
    },
    [setProducts]
  );

  const createAndShipTransfer = useCallback(
    (payload: CreateTransferPayload) => {
      if (payload.fromBranchId === payload.toBranchId) {
        return {
          ok: false,
          error: 'Cabang asal dan cabang tujuan harus berbeda.',
        };
      }
      const prod = products.find((p) => p.id === payload.productId);
      if (!prod) return { ok: false, error: 'Produk tidak ditemukan.' };
      const unit =
        prod.units.find((u) => u.id === payload.unitId) ?? prod.units[0];
      const totalBase = Math.round(payload.qty * unit.conversion);
      if (totalBase <= 0) {
        return { ok: false, error: 'Jumlah transfer wajib lebih dari 0.' };
      }

      const sourceStock = prod.stockByBranch[payload.fromBranchId] ?? 0;
      if (sourceStock < totalBase) {
        return {
          ok: false,
          error: `Stok ${prod.name} di ${getBranchById(payload.fromBranchId).name} tidak mencukupi untuk dikirim.`,
        };
      }

      const timestamp = formatCurrentTimestamp();
      const transferCode = `TRF-${new Date().getFullYear()}1120-${String(
        stockTransfers.length + 1
      ).padStart(2, '0')}`;

      const transfer: StockTransfer = {
        id: `trf-${Date.now()}`,
        transferCode,
        createdAt: timestamp,
        fromBranchId: payload.fromBranchId,
        fromBranchName: getBranchById(payload.fromBranchId).name,
        toBranchId: payload.toBranchId,
        toBranchName: getBranchById(payload.toBranchId).name,
        productId: prod.id,
        productName: prod.name,
        unitId: unit.id,
        unitLabel: unit.label,
        unitConversion: unit.conversion,
        qty: payload.qty,
        totalBaseUnits: totalBase,
        status: 'IN_TRANSIT',
        requestedBy: payload.requestedBy,
        loggedInSenderName: payload.loggedInActorName ?? payload.requestedBy,
        note: payload.note,
      };

      const nextSourceStock = sourceStock - totalBase;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === prod.id
            ? {
                ...p,
                stockByBranch: {
                  ...p.stockByBranch,
                  [payload.fromBranchId]: nextSourceStock,
                },
              }
            : p
        )
      );

      setStockTransfers((prev) => [transfer, ...prev]);

      setStockMovements((prev) => [
        {
          id: `mov-trf-out-${Date.now()}`,
          createdAt: timestamp,
          branchId: payload.fromBranchId,
          productId: prod.id,
          productName: prod.name,
          type: 'transfer_keluar',
          deltaBase: -totalBase,
          balanceAfterBase: nextSourceStock,
          reference: transferCode,
          actorName: payload.requestedBy,
          note: `Kirim POS ${payload.qty} ${unit.label} ke ${payload.toBranchId}`,
        },
        ...prev,
      ]);

      return { ok: true, transfer };
    },
    [products, stockTransfers.length, setProducts]
  );

  const receiveTransfer = useCallback(
    (
      transferId: string,
      actorName: string,
      receivedQtyInUnit?: number,
      loggedInActorName?: string
    ) => {
      const trf = stockTransfers.find((t) => t.id === transferId);
      if (!trf || trf.status !== 'IN_TRANSIT') {
        return { ok: false, error: 'Kiriman tidak valid atau sudah diterima.' };
      }

      const prod = products.find((p) => p.id === trf.productId);
      if (!prod) return { ok: false, error: 'Produk tidak ditemukan.' };

      const effectiveQty =
        receivedQtyInUnit !== undefined ? receivedQtyInUnit : trf.qty;
      if (Number.isNaN(effectiveQty) || effectiveQty < 0) {
        return { ok: false, error: 'Jumlah diterima tidak valid.' };
      }
      if (effectiveQty > trf.qty) {
        return {
          ok: false,
          error: `Jumlah diterima tidak boleh melebihi jumlah kirim (${trf.qty} ${trf.unitLabel}).`,
        };
      }

      const perUnitBase =
        trf.unitConversion ?? (trf.qty > 0 ? trf.totalBaseUnits / trf.qty : 1);
      const receivedBase = Math.round(effectiveQty * perUnitBase);
      const shortageQty = Number((trf.qty - effectiveQty).toFixed(2));
      const timestamp = formatCurrentTimestamp();

      const destStock = prod.stockByBranch[trf.toBranchId] ?? 0;
      const nextDestStock = destStock + receivedBase;

      setProducts((prev) =>
        prev.map((p) =>
          p.id === prod.id
            ? {
                ...p,
                stockByBranch: {
                  ...p.stockByBranch,
                  [trf.toBranchId]: nextDestStock,
                },
              }
            : p
        )
      );

      setStockTransfers((prev) =>
        prev.map((t) =>
          t.id === transferId
            ? {
                ...t,
                status: 'RECEIVED',
                receivedQty: effectiveQty,
                receivedBaseUnits: receivedBase,
                receivedBy: actorName,
                loggedInReceiverName: loggedInActorName ?? actorName,
                receivedAt: timestamp,
              }
            : t
        )
      );

      setStockMovements((prev) => [
        {
          id: `mov-trf-in-${Date.now()}`,
          createdAt: timestamp,
          branchId: trf.toBranchId,
          productId: prod.id,
          productName: prod.name,
          type: 'transfer_masuk',
          deltaBase: receivedBase,
          balanceAfterBase: nextDestStock,
          reference: trf.transferCode,
          actorName,
          note:
            shortageQty > 0
              ? `Terima ${effectiveQty}/${trf.qty} ${trf.unitLabel} dari ${trf.fromBranchId} (selisih kurang ${shortageQty})`
              : `Terima ${effectiveQty} ${trf.unitLabel} dari ${trf.fromBranchId}`,
        },
        ...prev,
      ]);

      if (shortageQty > 0) {
        addReviewFlag({
          branchId: trf.toBranchId,
          category: 'transfer_shortage',
          title: `Selisih Terima Transfer ${trf.transferCode} (${trf.productName})`,
          detail: `${getBranchById(trf.fromBranchId).shortCode} mengirim ${trf.qty} ${trf.unitLabel}, namun ${getBranchById(trf.toBranchId).shortCode} menerima ${effectiveQty} ${trf.unitLabel} (selisih kurang ${shortageQty} ${trf.unitLabel}).`,
          actorName,
          reference: trf.transferCode,
        });
      }

      return { ok: true, shortageQty };
    },
    [stockTransfers, products, setProducts, addReviewFlag]
  );

  return (
    <InventoryContext.Provider
      value={{
        stockMovements,
        stockTransfers,
        appendStockMovements,
        recordInitialStockSaldoAwal,
        receiveGoods,
        submitStockOpname,
        createAndShipTransfer,
        receiveTransfer,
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
