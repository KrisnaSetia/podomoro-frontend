import { INITIAL_STOCK_MOVEMENTS, INITIAL_TRANSFERS } from "@/src/data/posData";
import {
  calculateMovingAverageCost,
  evaluateUnitMarginWarnings,
  evaluateVariantMarginWarnings,
  getEffectiveBaseCostForVariant,
  getTotalStockAllBranches,
  getTotalStockAllBranchesForVariant,
} from "@/src/domain/inventoryMath";
import {
  getBaseCostPerStandardUnit,
  getReceiveUnitsForProduct,
  roundCostPrecision,
} from "@/src/domain/unitConversion";
import { apiRequest } from "@/src/services/apiClient";
import { API_ENDPOINTS } from "@/src/services/endpoints";
import type { BranchId } from "@/src/types/auth";
import type {
  MarginWarningItem,
  Product,
  StockMovement,
  StockMovementType,
  StockTransfer,
} from "@/src/types/pos";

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

export interface ApiStockRecord {
  id: string;
  branchId: BranchId;
  productId: string;
  variantName?: string | null;
  qtyBase: number;
}

export interface ReceiveStockApiResponse {
  stock: ApiStockRecord;
  movement: StockMovement;
  updatedUnits: Product["units"];
  marginWarnings: MarginWarningItem[];
}

// ============================================================================
// Endpoint Stocks, Movements, Receive (MAC) & Transfers (podomoro-be)
// ============================================================================

export async function listStocksApi(params?: {
  branchId?: BranchId;
  productId?: string;
}): Promise<ApiStockRecord[]> {
  const res = await apiRequest<{ stocks: ApiStockRecord[] }>(
    API_ENDPOINTS.inventory.stocks,
    { method: "GET", authMode: "app", query: params },
  );
  return res.stocks ?? [];
}

export async function listStockMovementsApi(params?: {
  branchId?: BranchId;
  productId?: string;
  from?: string;
  to?: string;
}): Promise<StockMovement[]> {
  const res = await apiRequest<{ movements: StockMovement[] }>(
    API_ENDPOINTS.inventory.movements,
    { method: "GET", authMode: "app", query: params },
  );
  return res.movements ?? [];
}

export async function listStockTransfersApi(params?: {
  status?: "BERHASIL" | "REFUND";
  search?: string;
}): Promise<StockTransfer[]> {
  const res = await apiRequest<{ transfers: StockTransfer[] }>(
    API_ENDPOINTS.inventory.transfers,
    { method: "GET", authMode: "app", query: params },
  );
  return res.transfers ?? [];
}

export async function receiveGoodsApi(
  payload: ReceiveStockPayload,
): Promise<ReceiveStockApiResponse> {
  return apiRequest<ReceiveStockApiResponse>(API_ENDPOINTS.inventory.receive, {
    method: "POST",
    authMode: "app",
    body: {
      branchId: payload.branchId,
      productId: payload.productId,
      variantName: payload.variantName ?? "",
      unitId: payload.unitId,
      qty: payload.qtyInUnit,
      purchaseTotalCost: payload.qtyInUnit * payload.purchasePricePerUnit,
      note: payload.note || undefined,
    },
  });
}

// ============================================================================
// Facade Kompatibilitas Sementara (sampai InventoryContext di M4C)
// ============================================================================

export const inventoryService = {
  getInitialStockMovements: () => INITIAL_STOCK_MOVEMENTS,
  getInitialTransfers: () => INITIAL_TRANSFERS,
  fetchTransfers: () => listStockTransfersApi(),

  computeReceiveGoodsOutcome(
    product: Product,
    payload: ReceiveStockPayload,
  ): ReceiveStockPreviewResult | null {
    const receiveUnits = getReceiveUnitsForProduct(product);
    const selectedUnit = receiveUnits.find((u) => u.id === payload.unitId);
    if (!selectedUnit || payload.qtyInUnit <= 0) return null;

    const incomingBaseQty = roundCostPrecision(
      payload.qtyInUnit * selectedUnit.conversion,
      4,
    );
    const incomingUnitCostBase =
      selectedUnit.conversion > 0
        ? roundCostPrecision(
            payload.purchasePricePerUnit / selectedUnit.conversion,
            4,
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
      : product.costStatus === "pending" || currentBaseCost <= 0;

    const nextBaseCost =
      wasPending || totalCurrentBaseAllBranches <= 0
        ? incomingUnitCostBase
        : calculateMovingAverageCost(
            totalCurrentBaseAllBranches,
            currentBaseCost,
            incomingBaseQty,
            incomingUnitCostBase,
          );

    const marginWarnings = payload.variantName
      ? evaluateVariantMarginWarnings(
          product,
          payload.variantName,
          nextBaseCost,
        )
      : evaluateUnitMarginWarnings(product.units, nextBaseCost);

    return {
      nextBaseCost,
      activatedPendingCost: wasPending && nextBaseCost > 0,
      incomingBaseQty,
      marginWarnings,
    };
  },

  async receiveGoodsRemote(payload: ReceiveStockPayload) {
    await receiveGoodsApi(payload);
  },

  async submitOpnameRemote(
    _branchId: BranchId,
    _adjustments: OpnameAdjustmentInput[],
    _actorName: string,
    _movementType: Extract<
      StockMovementType,
      "opname" | "saldo_awal"
    > = "opname",
  ) {
    // TODO: aktifkan setelah endpoint POST /api/v1/stocks/opname tersedia di backend
  },
};
