import {
  INITIAL_STOCK_MOVEMENTS,
  INITIAL_TRANSFERS,
} from '@/src/data/posData';
import {
  calculateMovingAverageCost,
  evaluateUnitMarginWarnings,
  evaluateVariantMarginWarnings,
  getEffectiveBaseCostForVariant,
  getTotalStockAllBranches,
  getTotalStockAllBranchesForVariant,
} from '@/src/domain/inventoryMath';
import {
  getBaseCostPerStandardUnit,
  getReceiveUnitsForProduct,
  roundCostPrecision,
} from '@/src/domain/unitConversion';
import { apiRequest, DATA_SOURCE_MODE } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import type { BranchId } from '@/src/types/auth';
import type {
  MarginWarningItem,
  Product,
  StockMovement,
  StockMovementType,
  StockTransfer,
} from '@/src/types/pos';

export interface ReceiveStockPayload {
  branchId: BranchId;
  productId: string;
  variantName?: string;
  supplierName: string;
  unitId: string;
  qtyInUnit: number;
  purchasePricePerUnit: number;
  actorName: string;
  note?: string;
}

export interface ReceiveStockPreviewResult {
  nextBaseCost: number;
  activatedPendingCost: boolean;
  incomingBaseQty: number;
  marginWarnings: MarginWarningItem[];
}

export interface OpnameAdjustmentInput {
  productId: string;
  actualBaseQty: number;
  reason: string;
}

export interface IInventoryService {
  getInitialStockMovements: () => StockMovement[];
  getInitialTransfers: () => StockTransfer[];
  fetchTransfers: () => Promise<StockTransfer[]>;
  computeReceiveGoodsOutcome: (
    product: Product,
    payload: ReceiveStockPayload
  ) => ReceiveStockPreviewResult | null;
  receiveGoodsRemote: (payload: ReceiveStockPayload) => Promise<void>;
  submitOpnameRemote: (
    branchId: BranchId,
    adjustments: OpnameAdjustmentInput[],
    actorName: string,
    movementType?: Extract<StockMovementType, 'opname' | 'saldo_awal'>
  ) => Promise<void>;
}

const mockInventoryService: IInventoryService = {
  getInitialStockMovements: () => INITIAL_STOCK_MOVEMENTS,
  getInitialTransfers: () => INITIAL_TRANSFERS,

  async fetchTransfers() {
    return INITIAL_TRANSFERS;
  },

  computeReceiveGoodsOutcome(product, payload) {
    const receiveUnits = getReceiveUnitsForProduct(product);
    const selectedUnit = receiveUnits.find((u) => u.id === payload.unitId);
    if (!selectedUnit || payload.qtyInUnit <= 0) return null;

    const incomingBaseQty = roundCostPrecision(
      payload.qtyInUnit * selectedUnit.conversion,
      4
    );
    const incomingUnitCostBase =
      selectedUnit.conversion > 0
        ? roundCostPrecision(
            payload.purchasePricePerUnit / selectedUnit.conversion,
            4
          )
        : 0;

    const totalCurrentBaseAllBranches = payload.variantName
      ? getTotalStockAllBranchesForVariant(product, payload.variantName)
      : getTotalStockAllBranches(product);
    const currentBaseCost = payload.variantName
      ? getEffectiveBaseCostForVariant(product, payload.variantName)
      : getBaseCostPerStandardUnit(product);
    const wasPending = payload.variantName
      ? currentBaseCost <= 0
      : product.costStatus === 'pending' || currentBaseCost <= 0;

    const nextBaseCost =
      wasPending || totalCurrentBaseAllBranches <= 0
        ? incomingUnitCostBase
        : calculateMovingAverageCost(
            totalCurrentBaseAllBranches,
            currentBaseCost,
            incomingBaseQty,
            incomingUnitCostBase
          );

    const marginWarnings = payload.variantName
      ? evaluateVariantMarginWarnings(product, payload.variantName, nextBaseCost)
      : evaluateUnitMarginWarnings(product.units, nextBaseCost);

    return {
      nextBaseCost,
      activatedPendingCost: wasPending && nextBaseCost > 0,
      incomingBaseQty,
      marginWarnings,
    };
  },

  async receiveGoodsRemote() {
    // Mock: ditangani oleh state domain lokal
  },

  async submitOpnameRemote() {
    // Mock: ditangani oleh state domain lokal
  },
};

const apiInventoryService: IInventoryService = {
  ...mockInventoryService,

  async fetchTransfers() {
    return apiRequest<StockTransfer[]>(API_ENDPOINTS.inventory.transfers);
  },

  async receiveGoodsRemote(payload) {
    await apiRequest(API_ENDPOINTS.inventory.receive, {
      method: 'POST',
      body: payload,
    });
  },

  async submitOpnameRemote(
    branchId,
    adjustments,
    actorName,
    movementType = 'opname'
  ) {
    await apiRequest(API_ENDPOINTS.inventory.opname, {
      method: 'POST',
      body: { branchId, adjustments, actorName, movementType },
    });
  },
};

export const inventoryService: IInventoryService =
  DATA_SOURCE_MODE === 'api' ? apiInventoryService : mockInventoryService;
