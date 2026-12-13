import {
  INITIAL_BRANCH_SETTINGS,
  INITIAL_DISCOUNT_PRESETS,
  INITIAL_MAX_CUSTOM_AMOUNT,
} from '@/src/data/posData';
import { apiRequest, DATA_SOURCE_MODE } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import type { BranchId } from '@/src/types/auth';
import type { BranchSettings, DiscountPreset } from '@/src/types/pos';

export interface ISettingsService {
  getInitialBranchSettings: () => Record<BranchId, BranchSettings>;
  getInitialDiscountPresets: () => DiscountPreset[];
  getInitialMaxCustomAmount: () => number;
  updateBranchSettings: (
    branchId: BranchId,
    patch: Partial<BranchSettings>
  ) => Promise<void>;
  updateMaxCustomAmount: (amount: number) => Promise<void>;
}

const mockSettingsService: ISettingsService = {
  getInitialBranchSettings: () => INITIAL_BRANCH_SETTINGS,
  getInitialDiscountPresets: () => INITIAL_DISCOUNT_PRESETS,
  getInitialMaxCustomAmount: () => INITIAL_MAX_CUSTOM_AMOUNT,

  async updateBranchSettings() {
    // Mock: ditangani oleh state domain lokal
  },

  async updateMaxCustomAmount() {
    // Mock: ditangani oleh state domain lokal
  },
};

const apiSettingsService: ISettingsService = {
  ...mockSettingsService,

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
