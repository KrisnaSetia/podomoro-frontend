import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { getBranchById } from '@/src/data/accounts';
import { authService, type CreateUserInput } from '@/src/services/authService';
import { settingsService } from '@/src/services/settingsService';
import type { BranchId, UserAccount } from '@/src/types/auth';
import type {
  AdminReviewFlag,
  BranchSettings,
  DiscountPreset,
  ReceiptPaperSize,
} from '@/src/types/pos';
import { formatCurrentTimestamp } from '@/src/utils/posHelpers';

const INITIAL_REVIEW_FLAGS: AdminReviewFlag[] = [
  {
    id: 'rev-trf-init-004',
    createdAt: '19 Nov 2026, 16:40',
    branchId: 'C2',
    category: 'transfer_shortage',
    title: 'Selisih Terima Transfer TRF-20261119-04 (Kopi Kapal Api Special Mix)',
    detail:
      'C3 mengirim 4 RENCENG (10 PCS), namun C2 menerima 3 RENCENG (10 PCS) (selisih kurang 1 RENCENG (10 PCS)).',
    actorName: 'Siti Rahmawati',
    reference: 'TRF-20261119-04',
    resolved: false,
  },
];

export interface SettingsContextValue {
  users: UserAccount[];
  branchSettings: Record<BranchId, BranchSettings>;
  maxCustomAmount: number;
  discountPresets: DiscountPreset[];
  reviewFlags: AdminReviewFlag[];
  addUser: (
    input: CreateUserInput
  ) => { ok: boolean; error?: string; user?: UserAccount };
  toggleUserActive: (userId: string) => { ok: boolean; error?: string };
  findActiveUserByPin: (
    pin: string,
    branchId?: BranchId,
    loggedInUser?: UserAccount | null
  ) => UserAccount | null;
  updateBranchPaperSize: (
    branchId: BranchId,
    paperSize: ReceiptPaperSize
  ) => void;
  updateBranchDeviceSettings: (
    branchId: BranchId,
    patch: Partial<BranchSettings>
  ) => void;
  updateMaxCustomAmount: (amount: number) => void;
  addDiscountPreset: (preset: Omit<DiscountPreset, 'id' | 'isActive'>) => void;
  toggleDiscountPreset: (presetId: string) => void;
  deleteDiscountPreset: (presetId: string) => void;
  addReviewFlag: (
    flag: Omit<AdminReviewFlag, 'id' | 'createdAt' | 'resolved'>
  ) => void;
  appendReviewFlags: (flags: AdminReviewFlag[]) => void;
  resolveReviewFlag: (flagId: string) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<UserAccount[]>(() =>
    authService.getInitialUsers()
  );
  const [branchSettings, setBranchSettings] = useState<
    Record<BranchId, BranchSettings>
  >(() => settingsService.getInitialBranchSettings());
  const [maxCustomAmount, setMaxCustomAmount] = useState<number>(() =>
    settingsService.getInitialMaxCustomAmount()
  );
  const [discountPresets, setDiscountPresets] = useState<DiscountPreset[]>(() =>
    settingsService.getInitialDiscountPresets()
  );
  const [reviewFlags, setReviewFlags] =
    useState<AdminReviewFlag[]>(INITIAL_REVIEW_FLAGS);

  const addUser = useCallback(
    (input: CreateUserInput) => {
      const cleanFullName = input.fullName.trim();
      const cleanUsername = input.username.trim().toLowerCase();
      const cleanPin = input.pin.replace(/\D/g, '');
      const assignedBranch: BranchId | null =
        input.role === 'admin' ? null : input.branchId ?? 'C1';

      if (!cleanFullName || !cleanUsername) {
        return { ok: false, error: 'Nama lengkap dan username wajib diisi.' };
      }
      if (input.password.length < 4) {
        return { ok: false, error: 'Password minimal 4 karakter.' };
      }
      if (cleanPin.length < 4 || cleanPin.length > 6) {
        return {
          ok: false,
          error: 'PIN harus terdiri dari 4 sampai 6 digit angka.',
        };
      }
      if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
        return {
          ok: false,
          error: `Username "${cleanUsername}" sudah digunakan.`,
        };
      }

      const pinCollision = users.find((u) => {
        if (u.pin !== cleanPin) return false;
        if (input.role === 'admin' || u.role === 'admin') return true;
        return u.branchId === assignedBranch;
      });

      if (pinCollision) {
        const scopeLabel = assignedBranch
          ? getBranchById(assignedBranch).name
          : 'semua cabang';
        return {
          ok: false,
          error: `PIN ${cleanPin} sudah digunakan oleh ${pinCollision.fullName} di ${scopeLabel}. Gunakan PIN lain.`,
        };
      }

      const firstName = cleanFullName.split(/\s+/)[0] || cleanFullName;
      const demoLabel =
        input.role === 'admin'
          ? 'Admin Pusat'
          : `Kasir ${
              assignedBranch === 'C1'
                ? 'Cabang 1'
                : assignedBranch === 'C2'
                ? 'Cabang 2'
                : 'Cabang 3'
            }`;

      const created: UserAccount = {
        id: `usr-${Date.now()}`,
        username: cleanUsername,
        password: input.password,
        name: firstName,
        fullName: cleanFullName,
        role: input.role,
        branchId: assignedBranch,
        pin: cleanPin,
        demoLabel,
        isActive: true,
      };

      void authService.createUser(input, users);
      setUsers((prev) => [...prev, created]);
      return { ok: true, user: created };
    },
    [users]
  );

  const toggleUserActive = useCallback(
    (userId: string) => {
      const target = users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Pengguna tidak ditemukan.' };

      if (target.role === 'admin' && target.isActive) {
        const activeAdmins = users.filter(
          (u) => u.role === 'admin' && u.isActive
        );
        if (activeAdmins.length <= 1) {
          return {
            ok: false,
            error: 'Admin aktif terakhir tidak dapat dinonaktifkan.',
          };
        }
      }

      void authService.toggleUserActive(userId, users);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, isActive: !u.isActive } : u))
      );
      return { ok: true };
    },
    [users]
  );

  const findActiveUserByPin = useCallback(
    (
      pin: string,
      branchId?: BranchId,
      loggedInUser?: UserAccount | null
    ): UserAccount | null => {
      const cleaned = pin.trim();
      if (cleaned.length < 4) return null;

      if (loggedInUser) {
        const currentAccount =
          users.find((u) => u.id === loggedInUser.id) ?? loggedInUser;
        if (currentAccount.isActive && currentAccount.pin === cleaned) {
          return currentAccount;
        }
      }

      const exactMatch = users.find(
        (u) =>
          u.isActive &&
          u.pin === cleaned &&
          (u.role === 'admin' || !branchId || u.branchId === branchId)
      );
      if (exactMatch) return exactMatch;

      return users.find((u) => u.isActive && u.pin === cleaned) ?? null;
    },
    [users]
  );

  const updateBranchPaperSize = useCallback(
    (branchId: BranchId, receiptPaperSize: ReceiptPaperSize) => {
      void settingsService.updateBranchSettings(branchId, { receiptPaperSize });
      setBranchSettings((prev) => ({
        ...prev,
        [branchId]: { ...prev[branchId], receiptPaperSize },
      }));
    },
    []
  );

  const updateBranchDeviceSettings = useCallback(
    (branchId: BranchId, patch: Partial<BranchSettings>) => {
      void settingsService.updateBranchSettings(branchId, patch);
      setBranchSettings((prev) => ({
        ...prev,
        [branchId]: { ...prev[branchId], ...patch },
      }));
    },
    []
  );

  const updateMaxCustomAmount = useCallback((amount: number) => {
    const nextAmount = Math.max(0, Math.round(amount));
    void settingsService.updateMaxCustomAmount(nextAmount);
    setMaxCustomAmount(nextAmount);
  }, []);

  const addDiscountPreset = useCallback(
    (preset: Omit<DiscountPreset, 'id' | 'isActive'>) => {
      const created: DiscountPreset = {
        ...preset,
        id: `disc-${Date.now()}`,
        isActive: true,
      };
      setDiscountPresets((prev) => [...prev, created]);
    },
    []
  );

  const toggleDiscountPreset = useCallback((presetId: string) => {
    setDiscountPresets((prev) =>
      prev.map((d) => (d.id === presetId ? { ...d, isActive: !d.isActive } : d))
    );
  }, []);

  const deleteDiscountPreset = useCallback((presetId: string) => {
    setDiscountPresets((prev) => prev.filter((d) => d.id !== presetId));
  }, []);

  const addReviewFlag = useCallback(
    (flag: Omit<AdminReviewFlag, 'id' | 'createdAt' | 'resolved'>) => {
      const next: AdminReviewFlag = {
        ...flag,
        id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: formatCurrentTimestamp(),
        resolved: false,
      };
      setReviewFlags((prev) => [next, ...prev]);
    },
    []
  );

  const appendReviewFlags = useCallback((flags: AdminReviewFlag[]) => {
    if (flags.length === 0) return;
    setReviewFlags((prev) => [...flags, ...prev]);
  }, []);

  const resolveReviewFlag = useCallback((flagId: string) => {
    setReviewFlags((prev) =>
      prev.map((f) => (f.id === flagId ? { ...f, resolved: true } : f))
    );
  }, []);

  return (
    <SettingsContext.Provider
      value={{
        users,
        branchSettings,
        maxCustomAmount,
        discountPresets,
        reviewFlags,
        addUser,
        toggleUserActive,
        findActiveUserByPin,
        updateBranchPaperSize,
        updateBranchDeviceSettings,
        updateMaxCustomAmount,
        addDiscountPreset,
        toggleDiscountPreset,
        deleteDiscountPreset,
        addReviewFlag,
        appendReviewFlags,
        resolveReviewFlag,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings harus digunakan di dalam SettingsProvider');
  }
  return ctx;
}
