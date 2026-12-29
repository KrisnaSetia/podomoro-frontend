import { useCallback, useMemo } from 'react';
import { useWorkspace } from '@/src/context/StoreHydrationBridge';
import * as settings from '@/src/services/settingsService';
import * as auth from '@/src/services/authService';
import { resolveImage } from '@/src/services/uploadService';
import type { BranchInfo, UserRole } from '@/src/types/auth';
import type { BranchSettings, StoreProfile } from '@/src/types/pos';

export function useSettings() {
  const { data, save, run, scope, local, setLocal } = useWorkspace();
  const { branches, branchSettings } = data;
  const getBranchInfo = useCallback(
    (id: string): BranchInfo =>
      branches.find((b) => b.id === id) ?? {
        id,
        name: 'Cabang',
        code: '',
        shortCode: '',
        address: '',
        isActive: false,
      },
    [branches]
  );
  const merged = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(branchSettings).map(([id, b]) => [id, { ...b, ...local[id] }])
      ),
    [branchSettings, local]
  );
  return {
    ...data,
    getBranchInfo,
    branchSettings: merged,
    updateStoreProfile: (input: Omit<StoreProfile, 'storeId'>) =>
      run(async () =>
        settings.updateStoreProfileApi({
          ...input,
          logoUrl: await resolveImage(input.logoUrl, 'logos'),
          ownerPhone: input.ownerPhone ?? '',
        })
      ),
    addBranch: (input: Parameters<typeof settings.createBranchApi>[0]) =>
      save(() => settings.createBranchApi(input)),
    updateBranch: (id: string, patch: Partial<BranchInfo>) =>
      save(() => settings.updateBranchApi(id, patch)),
    deleteBranch: (id: string) =>
      save(async () => {
        await settings.deleteBranchApi(id);
        return {};
      }),
    addUser: (input: auth.CreateUserInput) =>
      save(async () => {
        if (input.role === 'owner') throw new Error('Tidak dapat menambahkan Owner.');
        return { user: await auth.createUserApi({ ...input, role: input.role }) };
      }),
    updateUser: (
      id: string,
      input: { fullName: string; role: UserRole; branchId: string | null; pin?: string }
    ) =>
      save(() =>
        auth.updateUserApi(id, {
          ...input,
          role: input.role === 'owner' ? undefined : input.role,
          pin: input.pin || undefined,
        })
      ),
    deleteUser: (id: string) =>
      save(async () => {
        await auth.deleteUserApi(id);
        return {};
      }),
    toggleUserActive: (id: string) => save(() => auth.toggleUserActiveApi(id)),
    updateBranchDeviceSettings: async (id: string, patch: Partial<BranchSettings>) => {
      if (patch.printerConnected !== undefined || patch.scannerConnected !== undefined) {
        const next = { ...local, [id]: { ...local[id], ...patch } };
        localStorage.setItem('devices:' + scope, JSON.stringify(next));
        setLocal(next);
        return true;
      }
      return run(() => settings.updateBranchSettingsApi(id, patch));
    },
    updateMaxCustomAmount: (amount: number) => run(() => settings.updateMaxCustomAmountApi(amount)),
    addDiscountPreset: (input: Parameters<typeof settings.createDiscountPresetApi>[0]) =>
      run(() => settings.createDiscountPresetApi(input)),
    updateDiscountPreset: (
      id: string,
      patch: Parameters<typeof settings.updateDiscountPresetApi>[1]
    ) => run(() => settings.updateDiscountPresetApi(id, patch)),
    deleteDiscountPreset: (id: string) => run(() => settings.deleteDiscountPresetApi(id)),
    resolveReviewFlag: (id: string) => run(() => settings.resolveReviewFlagApi(id)),
  };
}
