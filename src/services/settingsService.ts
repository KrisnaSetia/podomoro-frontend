import type { ApiStorePayload } from "@/src/services/authService";
import { apiRequest } from "@/src/services/apiClient";
import { API_ENDPOINTS } from "@/src/services/endpoints";
import type { BranchId, BranchInfo } from "@/src/types/auth";
import type {
  AdminReviewFlag,
  BranchSettings,
  DiscountPreset,
  StoreProfile,
} from "@/src/types/pos";

// ============================================================================
// Endpoint Store, Branches, Discount Presets & Review Flags (podomoro-be)
// ============================================================================

export async function fetchStoreApi(signal?: AbortSignal): Promise<{
  store: ApiStorePayload;
  branches: BranchInfo[];
}> {
  return apiRequest<{ store: ApiStorePayload; branches: BranchInfo[] }>(
    API_ENDPOINTS.stores.current,
    { method: "GET", authMode: "app", signal },
  );
}

export async function updateStoreProfileApi(
  patch: Partial<Omit<StoreProfile, "storeId" | "logoUrl">> & {
    logoUrl?: string | null;
  },
): Promise<ApiStorePayload> {
  const res = await apiRequest<{ store: ApiStorePayload }>(
    API_ENDPOINTS.stores.current,
    {
      method: "PATCH",
      authMode: "app",
      body: patch,
    },
  );
  return res.store;
}

export async function listBranchesApi(
  signal?: AbortSignal,
): Promise<BranchInfo[]> {
  const res = await apiRequest<{ branches: BranchInfo[] }>(
    API_ENDPOINTS.branches.list,
    { method: "GET", authMode: "app", signal },
  );
  return res.branches;
}

export async function createBranchApi(input: {
  code?: string;
  name: string;
  city?: string;
  address: string;
  phone?: string;
  isMainBranch?: boolean;
}): Promise<BranchInfo> {
  const res = await apiRequest<{ branch: BranchInfo }>(
    API_ENDPOINTS.branches.list,
    {
      method: "POST",
      authMode: "app",
      body: input,
    },
  );
  return res.branch;
}

export async function updateBranchApi(
  branchId: BranchId,
  patch: Partial<Omit<BranchInfo, "id" | "shortCode">>,
): Promise<BranchInfo> {
  const res = await apiRequest<{ branch: BranchInfo }>(
    API_ENDPOINTS.branches.byId(branchId),
    {
      method: "PATCH",
      authMode: "app",
      body: patch,
    },
  );
  return res.branch;
}

export async function deleteBranchApi(branchId: BranchId): Promise<void> {
  await apiRequest<{ deleted: boolean }>(
    API_ENDPOINTS.branches.byId(branchId),
    { method: "DELETE", authMode: "app" },
  );
}

export async function updateBranchSettingsApi(
  branchId: BranchId,
  patch: Partial<BranchSettings>,
): Promise<void> {
  await apiRequest(API_ENDPOINTS.branches.settings(branchId), {
    method: "PATCH",
    authMode: "app",
    body: {
      receiptPaperSize: patch.receiptPaperSize,
      receiptHeaderNote: patch.receiptHeaderNote,
      receiptFooterNote: patch.receiptFooterNote,
    },
  });
}

export async function listDiscountPresetsApi(
  signal?: AbortSignal,
): Promise<DiscountPreset[]> {
  const res = await apiRequest<{ presets: DiscountPreset[] }>(
    API_ENDPOINTS.settings.discountPresets,
    { method: "GET", authMode: "app", signal },
  );
  return res.presets.map((p) => ({ ...p, value: Number(p.value) }));
}

export async function createDiscountPresetApi(input: {
  label: string;
  type: "amount" | "percent";
  value: number;
}): Promise<DiscountPreset> {
  const res = await apiRequest<{ preset: DiscountPreset }>(
    API_ENDPOINTS.settings.discountPresets,
    { method: "POST", authMode: "app", body: input },
  );
  return res.preset;
}

export async function updateDiscountPresetApi(
  id: string,
  patch: Partial<{
    label: string;
    type: "amount" | "percent";
    value: number;
    isActive: boolean;
  }>,
): Promise<DiscountPreset> {
  const res = await apiRequest<{ preset: DiscountPreset }>(
    API_ENDPOINTS.settings.discountPresetById(id),
    { method: "PATCH", authMode: "app", body: patch },
  );
  return res.preset;
}

export async function deleteDiscountPresetApi(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(
    API_ENDPOINTS.settings.discountPresetById(id),
    { method: "DELETE", authMode: "app" },
  );
}

export async function updateMaxCustomAmountApi(
  amount: number,
): Promise<number> {
  const res = await apiRequest<{ maxCustomAmount: number }>(
    API_ENDPOINTS.settings.maxCustomAmount,
    { method: "PATCH", authMode: "app", body: { amount } },
  );
  return res.maxCustomAmount;
}

export async function listReviewFlagsApi(
  signal?: AbortSignal,
): Promise<AdminReviewFlag[]> {
  const res = await apiRequest<{ reviewFlags: AdminReviewFlag[] }>(
    API_ENDPOINTS.settings.reviewFlags,
    { method: "GET", authMode: "app", signal },
  );
  return res.reviewFlags;
}

export async function resolveReviewFlagApi(
  flagId: string,
): Promise<AdminReviewFlag> {
  const res = await apiRequest<{ reviewFlag: AdminReviewFlag }>(
    API_ENDPOINTS.settings.resolveReviewFlag(flagId),
    { method: "PATCH", authMode: "app" },
  );
  return res.reviewFlag;
}
