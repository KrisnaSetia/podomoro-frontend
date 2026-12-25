import { BRANCHES, INITIAL_STORE_PROFILE } from "@/src/data/accounts";
import {
  INITIAL_BRANCH_SETTINGS,
  INITIAL_DISCOUNT_PRESETS,
  INITIAL_MAX_CUSTOM_AMOUNT,
} from "@/src/data/posData";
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

export async function fetchStoreApi(): Promise<{
  store: StoreProfile;
  branches: BranchInfo[];
}> {
  return apiRequest<{ store: StoreProfile; branches: BranchInfo[] }>(
    API_ENDPOINTS.stores.current,
    { method: "GET", authMode: "app" },
  );
}

export async function updateStoreProfileApi(
  patch: Partial<Omit<StoreProfile, "storeId">>,
): Promise<StoreProfile> {
  const res = await apiRequest<{ store: StoreProfile }>(
    API_ENDPOINTS.stores.current,
    {
      method: "PATCH",
      authMode: "app",
      body: patch,
    },
  );
  return res.store;
}

export async function listBranchesApi(): Promise<BranchInfo[]> {
  const res = await apiRequest<{ branches: BranchInfo[] }>(
    API_ENDPOINTS.branches.list,
    { method: "GET", authMode: "app" },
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

export async function listDiscountPresetsApi(): Promise<DiscountPreset[]> {
  const res = await apiRequest<{ presets: DiscountPreset[] }>(
    API_ENDPOINTS.settings.discountPresets,
    { method: "GET", authMode: "app" },
  );
  return res.presets;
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
  patch: Partial<{ label: string; type: "amount" | "percent"; value: number }>,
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

export async function listReviewFlagsApi(): Promise<AdminReviewFlag[]> {
  const res = await apiRequest<{ reviewFlags: AdminReviewFlag[] }>(
    API_ENDPOINTS.settings.reviewFlags,
    { method: "GET", authMode: "app" },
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

// ============================================================================
// Facade Kompatibilitas Sementara (sampai SettingsContext di M4B)
// ============================================================================

export const settingsService = {
  getInitialStoreProfile: () => INITIAL_STORE_PROFILE,
  getInitialBranches: () => BRANCHES,
  getInitialBranchSettings: () => INITIAL_BRANCH_SETTINGS,
  getInitialDiscountPresets: () => INITIAL_DISCOUNT_PRESETS,
  getInitialMaxCustomAmount: () => INITIAL_MAX_CUSTOM_AMOUNT,

  async updateStoreProfile(profile: StoreProfile) {
    await updateStoreProfileApi({
      storeName: profile.storeName,
      logoUrl: profile.logoUrl,
      ownerName: profile.ownerName,
      ownerEmail: profile.ownerEmail,
      ownerPhone: profile.ownerPhone,
    });
  },

  async updateBranchSettings(
    branchId: BranchId,
    patch: Partial<BranchSettings>,
  ) {
    await updateBranchSettingsApi(branchId, patch);
  },

  async updateMaxCustomAmount(amount: number) {
    await updateMaxCustomAmountApi(amount);
  },
};
