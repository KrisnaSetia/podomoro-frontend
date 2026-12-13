import { BRANCHES, INITIAL_STORE_PROFILE } from '@/src/data/accounts';
import {
  INITIAL_BRANCH_SETTINGS,
  INITIAL_DISCOUNT_PRESETS,
  INITIAL_MAX_CUSTOM_AMOUNT,
} from '@/src/data/posData';
import { apiRequest, DATA_SOURCE_MODE } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import type { BranchId, BranchInfo } from '@/src/types/auth';
import type {
  BranchSettings,
  DiscountPreset,
  StoreProfile,
} from '@/src/types/pos';

export interface ISettingsService {
  getInitialStoreProfile: () => StoreProfile;
  getInitialBranches: () => BranchInfo[];
  getInitialBranchSettings: () => Record<BranchId, BranchSettings>;
  getInitialDiscountPresets: () => DiscountPreset[];
  getInitialMaxCustomAmount: () => number;
  updateStoreProfile: (profile: StoreProfile) => Promise<void>;
  updateBranchSettings: (
    branchId: BranchId,
    patch: Partial<BranchSettings>
  ) => Promise<void>;
  updateMaxCustomAmount: (amount: number) => Promise<void>;
}

const mockSettingsService: ISettingsService = {
  getInitialStoreProfile: () => INITIAL_STORE_PROFILE,
  getInitialBranches: () => BRANCHES,
  getInitialBranchSettings: () => INITIAL_BRANCH_SETTINGS,
  getInitialDiscountPresets: () => INITIAL_DISCOUNT_PRESETS,
  getInitialMaxCustomAmount: () => INITIAL_MAX_CUSTOM_AMOUNT,

  async updateStoreProfile() {
    // Mock: ditangani oleh state domain lokal
  },

  async updateBranchSettings() {
    // Mock: ditangani oleh state domain lokal
  },

  async updateMaxCustomAmount() {
    // Mock: ditangani oleh state domain lokal
  },
};

const apiSettingsService: ISettingsService = {
  ...mockSettingsService,

  async updateStoreProfile(profile) {
    await apiRequest('/api/v1/store/profile', {
      method: 'PUT',
      body: profile,
    });
  },

  async updateBranchSettings(branchId, patch) {
    await apiRequest(API_ENDPOINTS.branches.settings(branchId), {
      method: 'PATCH',
      body: patch,
    });
  },

  async updateMaxCustomAmount(amount) {
    await apiRequest(API_ENDPOINTS.settings.maxCustomAmount, {
      method: 'PATCH',
      body: { amount },
    });
  },
};

export const settingsService: ISettingsService =
  DATA_SOURCE_MODE === 'api' ? apiSettingsService : mockSettingsService;
