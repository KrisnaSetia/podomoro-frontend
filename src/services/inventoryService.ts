import { apiRequest } from "@/src/services/apiClient";
import { API_ENDPOINTS } from "@/src/services/endpoints";
import type { BranchId } from "@/src/types/auth";
import type { Product, StockMovement, StockTransfer } from "@/src/types/pos";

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
  marginWarnings: Array<{
    unitId: string;
    label: string;
    price: number;
    newCostPrice: number;
  }>;
}

// ============================================================================
// Endpoint Stocks, Movements, Receive (MAC) & Transfers (podomoro-be)
// ============================================================================

export async function listStocksApi(
  params?: {
    branchId?: BranchId;
    productId?: string;
  },
  signal?: AbortSignal,
): Promise<ApiStockRecord[]> {
  const res = await apiRequest<{ stocks: ApiStockRecord[] }>(
    API_ENDPOINTS.inventory.stocks,
    { method: "GET", authMode: "app", query: params, signal },
  );
  return res.stocks ?? [];
}

export async function listStockMovementsApi(
  params?: {
    branchId?: BranchId;
    productId?: string;
    from?: string;
    to?: string;
  },
  signal?: AbortSignal,
): Promise<StockMovement[]> {
  const res = await apiRequest<{ movements: StockMovement[] }>(
    API_ENDPOINTS.inventory.movements,
    { method: "GET", authMode: "app", query: params, signal },
  );
  return res.movements ?? [];
}

export async function listStockTransfersApi(
  params?: {
    status?: "BERHASIL" | "REFUND";
    search?: string;
  },
  signal?: AbortSignal,
): Promise<StockTransfer[]> {
  const res = await apiRequest<{ transfers: StockTransfer[] }>(
    API_ENDPOINTS.inventory.transfers,
    { method: "GET", authMode: "app", query: params, signal },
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
      note:
        [payload.supplierName, payload.note]
          .filter(Boolean)
          .join(" · ")
          .slice(0, 500) || undefined,
    },
  });
}
