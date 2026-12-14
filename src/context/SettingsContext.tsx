import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { DEMO_STORE_ID, getBranchById } from '@/src/data/accounts';
import { authService, type CreateUserInput } from '@/src/services/authService';
import { settingsService } from '@/src/services/settingsService';
import type { BranchId, BranchInfo, UserAccount, UserRole } from '@/src/types/auth';
import type {
  AdminReviewFlag,
  BranchSettings,
  DiscountPreset,
  ReceiptPaperSize,
  StoreProfile,
} from '@/src/types/pos';
import { formatCurrentTimestamp } from '@/src/utils/posHelpers';
import {
  readLocalJson,
  readLocalString,
  WORKSPACE_STORAGE_KEYS,
  writeLocalJson,
  writeLocalString,
  type PersistedSessionData,
} from '@/src/utils/workspaceStorage';

export interface BranchInput {
  code?: string;
  name: string;
  address: string;
  phone?: string;
  isMainBranch?: boolean;
  isActive?: boolean;
}

export interface RegisterNewStorePayload {
  username: string;
  email: string;
  password: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone?: string;
  storeName: string;
  logoUrl?: string;
  branches: {
    code?: string;
    name: string;
    address: string;
    phone?: string;
    isMainBranch?: boolean;
  }[];
}

export interface UpdateUserInput {
  fullName?: string;
  email?: string;
  role?: UserRole;
  branchId?: BranchId | null;
  pin?: string;
  password?: string;
}

interface StoreSettingsWorkspace {
  storeProfile: StoreProfile;
  branches: BranchInfo[];
  branchSettings: Record<BranchId, BranchSettings>;
  maxCustomAmount: number;
  discountPresets: DiscountPreset[];
  reviewFlags: AdminReviewFlag[];
}

const DEFAULT_BRANCH_SETTINGS: BranchSettings = {
  receiptPaperSize: '58mm',
  printerConnected: true,
  scannerConnected: true,
  receiptHeaderNote: '',
  receiptFooterNote: 'Terima kasih telah berbelanja',
};

const INITIAL_REVIEW_FLAGS: AdminReviewFlag[] = [
  {
    id: 'rev-trf-init-004',
    createdAt: '19 Nov 2026, 16:40',
    branchId: 'C2',
    category: 'transfer_shortage',
    title: 'Catatan Stok Cabang 2',
    detail: 'Contoh catatan tinjauan admin operasional cabang.',
    actorName: 'Siti Rahmawati',
    reference: 'REV-001',
    resolved: false,
  },
];

function createDemoSettingsWorkspace(): StoreSettingsWorkspace {
  return {
    storeProfile: settingsService.getInitialStoreProfile(),
    branches: settingsService.getInitialBranches(),
    branchSettings: settingsService.getInitialBranchSettings(),
    maxCustomAmount: settingsService.getInitialMaxCustomAmount(),
    discountPresets: settingsService.getInitialDiscountPresets(),
    reviewFlags: INITIAL_REVIEW_FLAGS,
  };
}

function normalizeStoreNameKey(rawName: string): string {
  return rawName.trim().replace(/\s+/g, ' ').toLowerCase();
}

function hydrateSettingsWorkspaces(): Record<string, StoreSettingsWorkspace> {
  const saved = readLocalJson<Record<string, StoreSettingsWorkspace>>(
    WORKSPACE_STORAGE_KEYS.SETTINGS_WORKSPACES
  );
  if (saved && typeof saved === 'object') {
    return {
      ...saved,
      [DEMO_STORE_ID]: saved[DEMO_STORE_ID] ?? createDemoSettingsWorkspace(),
    };
  }
  return {
    [DEMO_STORE_ID]: createDemoSettingsWorkspace(),
  };
}

function hydrateAllUsers(): UserAccount[] {
  const demoUsers = authService.getInitialUsers();
  const saved = readLocalJson<UserAccount[]>(WORKSPACE_STORAGE_KEYS.ALL_USERS);
  if (Array.isArray(saved) && saved.length > 0) {
    const existingIds = new Set(saved.map((u) => u.id));
    const missingDemo = demoUsers.filter((d) => !existingIds.has(d.id));
    return [...missingDemo, ...saved];
  }
  return demoUsers;
}

function hydrateInitialActiveStoreId(
  workspaces: Record<string, StoreSettingsWorkspace>,
  users: UserAccount[]
): string {
  const savedSession = readLocalJson<PersistedSessionData>(
    WORKSPACE_STORAGE_KEYS.SESSION
  );
  if (savedSession?.userId) {
    const sessionUser = users.find(
      (u) => u.id === savedSession.userId && u.isActive
    );
    if (sessionUser && workspaces[sessionUser.storeId]) {
      return sessionUser.storeId;
    }
  }
  if (savedSession?.storeId && workspaces[savedSession.storeId]) {
    return savedSession.storeId;
  }
  const savedActiveId = readLocalString(WORKSPACE_STORAGE_KEYS.ACTIVE_STORE_ID);
  if (savedActiveId && workspaces[savedActiveId]) {
    return savedActiveId;
  }
  return DEMO_STORE_ID;
}

export interface SettingsContextValue {
  activeStoreId: string;
  switchActiveStore: (storeId: string) => void;
  getStoreProfileById: (storeId: string) => StoreProfile | undefined;
  getStoreBranchInfo: (storeId: string, branchId: BranchId) => BranchInfo;
  isStoreNameRegistered: (storeName: string, excludeStoreId?: string) => boolean;

  storeProfile: StoreProfile;
  updateStoreProfile: (patch: Partial<StoreProfile>) => void;
  branches: BranchInfo[];
  activeBranches: BranchInfo[];
  getBranchInfo: (branchId: BranchId) => BranchInfo;
  addBranch: (
    input: BranchInput
  ) => { ok: boolean; error?: string; branch?: BranchInfo };
  updateBranch: (
    branchId: BranchId,
    patch: Partial<BranchInput>
  ) => { ok: boolean; error?: string };
  deleteBranch: (branchId: BranchId) => { ok: boolean; error?: string };
  registerNewStore: (
    payload: RegisterNewStorePayload
  ) => { ok: boolean; error?: string; user?: UserAccount; mainBranchId?: BranchId };

  users: UserAccount[];
  allUsers: UserAccount[];
  branchSettings: Record<BranchId, BranchSettings>;
  maxCustomAmount: number;
  discountPresets: DiscountPreset[];
  reviewFlags: AdminReviewFlag[];
  addUser: (
    input: CreateUserInput & { email?: string }
  ) => { ok: boolean; error?: string; user?: UserAccount };
  updateUser: (
    userId: string,
    patch: UpdateUserInput
  ) => { ok: boolean; error?: string };
  deleteUser: (
    userId: string,
    currentActorId?: string
  ) => { ok: boolean; error?: string };
  toggleUserActive: (userId: string) => { ok: boolean; error?: string };
  changeUserPassword: (
    userId: string,
    currentPassword: string,
    newPassword: string
  ) => { ok: boolean; error?: string };
  resetPasswordByIdentifier: (
    identifier: string,
    newPassword: string
  ) => { ok: boolean; error?: string; user?: UserAccount };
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
  const [workspacesByStoreId, setWorkspacesByStoreId] = useState<
    Record<string, StoreSettingsWorkspace>
  >(() => hydrateSettingsWorkspaces());

  const [allUsers, setAllUsers] = useState<UserAccount[]>(() =>
    hydrateAllUsers()
  );

  const [activeStoreIdState, setActiveStoreIdState] = useState<string>(() =>
    hydrateInitialActiveStoreId(workspacesByStoreId, allUsers)
  );

  const activeStoreId = workspacesByStoreId[activeStoreIdState]
    ? activeStoreIdState
    : DEMO_STORE_ID;

  // Simpan secara persisten ke localStorage setiap ada perubahan workspace, user, atau activeStoreId
  useEffect(() => {
    writeLocalJson(
      WORKSPACE_STORAGE_KEYS.SETTINGS_WORKSPACES,
      workspacesByStoreId
    );
  }, [workspacesByStoreId]);

  useEffect(() => {
    writeLocalJson(WORKSPACE_STORAGE_KEYS.ALL_USERS, allUsers);
  }, [allUsers]);

  useEffect(() => {
    writeLocalString(WORKSPACE_STORAGE_KEYS.ACTIVE_STORE_ID, activeStoreId);
  }, [activeStoreId]);

  const currentWorkspace =
    workspacesByStoreId[activeStoreId] ?? workspacesByStoreId[DEMO_STORE_ID];

  const {
    storeProfile,
    branches,
    branchSettings,
    maxCustomAmount,
    discountPresets,
    reviewFlags,
  } = currentWorkspace;

  const switchActiveStore = useCallback((storeId: string) => {
    setActiveStoreIdState(storeId);
    writeLocalString(WORKSPACE_STORAGE_KEYS.ACTIVE_STORE_ID, storeId);
  }, []);

  const getStoreProfileById = useCallback(
    (storeId: string): StoreProfile | undefined =>
      workspacesByStoreId[storeId]?.storeProfile,
    [workspacesByStoreId]
  );

  const getStoreBranchInfo = useCallback(
    (storeId: string, branchId: BranchId): BranchInfo => {
      const targetBranches =
        workspacesByStoreId[storeId]?.branches ?? branches;
      return getBranchById(branchId, targetBranches);
    },
    [workspacesByStoreId, branches]
  );

  const isStoreNameRegistered = useCallback(
    (candidateName: string, excludeStoreId?: string): boolean => {
      const normalized = normalizeStoreNameKey(candidateName);
      if (!normalized) return false;
      return Object.values(workspacesByStoreId).some((ws) => {
        if (excludeStoreId && ws.storeProfile.storeId === excludeStoreId) {
          return false;
        }
        return (
          normalizeStoreNameKey(ws.storeProfile.storeName) === normalized
        );
      });
    },
    [workspacesByStoreId]
  );

  const updateCurrentWorkspace = useCallback(
    (updater: (ws: StoreSettingsWorkspace) => StoreSettingsWorkspace) => {
      setWorkspacesByStoreId((prev) => {
        const current = prev[activeStoreId] ?? prev[DEMO_STORE_ID];
        if (!current) return prev;
        return {
          ...prev,
          [activeStoreId]: updater(current),
        };
      });
    },
    [activeStoreId]
  );

  const users = useMemo(
    () => allUsers.filter((u) => u.storeId === activeStoreId),
    [allUsers, activeStoreId]
  );

  const activeBranches = useMemo(
    () => branches.filter((b) => b.isActive !== false),
    [branches]
  );

  const getBranchInfo = useCallback(
    (branchId: BranchId): BranchInfo => getBranchById(branchId, branches),
    [branches]
  );

  const updateStoreProfile = useCallback(
    (patch: Partial<StoreProfile>) => {
      updateCurrentWorkspace((ws) => {
        const next: StoreProfile = {
          ...ws.storeProfile,
          ...patch,
          storeId: ws.storeProfile.storeId,
        };
        void settingsService.updateStoreProfile(next);
        return { ...ws, storeProfile: next };
      });
    },
    [updateCurrentWorkspace]
  );

  const addBranch = useCallback(
    (input: BranchInput) => {
      const cleanName = input.name.trim();
      const cleanAddress = input.address.trim();
      if (!cleanName || !cleanAddress) {
        return { ok: false, error: 'Nama cabang dan alamat wajib diisi.' };
      }

      const nextIndex = branches.length + 1;
      const rawCode = (input.code?.trim() || `C${nextIndex}`)
        .toUpperCase()
        .replace(/\s+/g, '-');
      if (branches.some((b) => b.code.toUpperCase() === rawCode)) {
        return {
          ok: false,
          error: `Kode cabang "${rawCode}" sudah digunakan di toko ini.`,
        };
      }

      const created: BranchInfo = {
        id: rawCode,
        code: rawCode,
        shortCode: rawCode,
        name: cleanName,
        address: cleanAddress,
        phone: input.phone?.trim() || undefined,
        isMainBranch: Boolean(input.isMainBranch),
        isActive: input.isActive ?? true,
      };

      updateCurrentWorkspace((ws) => {
        const normalized = created.isMainBranch
          ? ws.branches.map((b) => ({ ...b, isMainBranch: false }))
          : ws.branches;
        return {
          ...ws,
          branches: [...normalized, created],
          branchSettings: {
            ...ws.branchSettings,
            [created.id]: ws.branchSettings[created.id] ?? {
              ...DEFAULT_BRANCH_SETTINGS,
            },
          },
        };
      });

      return { ok: true, branch: created };
    },
    [branches, updateCurrentWorkspace]
  );

  const updateBranch = useCallback(
    (branchId: BranchId, patch: Partial<BranchInput>) => {
      const target = branches.find((b) => b.id === branchId);
      if (!target) return { ok: false, error: 'Cabang tidak ditemukan.' };

      if (patch.isActive === false && target.isActive) {
        const otherActive = branches.some(
          (b) => b.id !== branchId && b.isActive
        );
        if (!otherActive) {
          return {
            ok: false,
            error: 'Minimal harus tersisa 1 cabang aktif.',
          };
        }
      }

      updateCurrentWorkspace((ws) => ({
        ...ws,
        branches: ws.branches.map((b) => {
          if (b.id === branchId) {
            const nextCode = patch.code?.trim()
              ? patch.code.trim().toUpperCase()
              : b.code;
            return {
              ...b,
              code: nextCode,
              shortCode: nextCode,
              name: patch.name !== undefined ? patch.name.trim() : b.name,
              address:
                patch.address !== undefined ? patch.address.trim() : b.address,
              phone: patch.phone !== undefined ? patch.phone.trim() : b.phone,
              isMainBranch:
                patch.isMainBranch !== undefined
                  ? patch.isMainBranch
                  : b.isMainBranch,
              isActive:
                patch.isActive !== undefined ? patch.isActive : b.isActive,
            };
          }
          if (patch.isMainBranch) {
            return { ...b, isMainBranch: false };
          }
          return b;
        }),
      }));

      return { ok: true };
    },
    [branches, updateCurrentWorkspace]
  );

  const deleteBranch = useCallback(
    (branchId: BranchId) => {
      const target = branches.find((b) => b.id === branchId);
      if (!target) return { ok: false, error: 'Cabang tidak ditemukan.' };

      const remainingActive = branches.filter(
        (b) => b.id !== branchId && b.isActive
      );
      if (remainingActive.length === 0) {
        return {
          ok: false,
          error: 'Minimal harus tersisa 1 cabang aktif di toko Anda.',
        };
      }

      updateCurrentWorkspace((ws) => {
        const filtered = ws.branches.filter((b) => b.id !== branchId);
        const normalized =
          target.isMainBranch && filtered.length > 0
            ? filtered.map((b, idx) =>
                idx === 0 ? { ...b, isMainBranch: true } : b
              )
            : filtered;
        return { ...ws, branches: normalized };
      });

      return { ok: true };
    },
    [branches, updateCurrentWorkspace]
  );

  const registerNewStore = useCallback(
    (payload: RegisterNewStorePayload) => {
      const cleanUsername = payload.username.trim().toLowerCase();
      const cleanEmail = payload.email.trim().toLowerCase();
      const cleanOwnerName = payload.ownerName.trim();
      const cleanStoreName = payload.storeName.trim().replace(/\s+/g, ' ');

      if (!cleanUsername || !cleanEmail || !cleanOwnerName || !cleanStoreName) {
        return { ok: false, error: 'Lengkapi seluruh data pendaftaran wajib.' };
      }

      if (isStoreNameRegistered(cleanStoreName)) {
        return {
          ok: false,
          error: `Toko "${cleanStoreName}" sudah terdaftar. Pendaftaran cukup dilakukan 1 kali per toko — silakan masuk melalui halaman Login.`,
        };
      }

      if (allUsers.some((u) => u.username.toLowerCase() === cleanUsername)) {
        return {
          ok: false,
          error: `Username "${cleanUsername}" sudah digunakan. Silakan masuk melalui halaman Login.`,
        };
      }
      if (allUsers.some((u) => u.email?.toLowerCase() === cleanEmail)) {
        return {
          ok: false,
          error: `Email "${cleanEmail}" sudah terdaftar untuk sebuah toko. Silakan masuk melalui halaman Login.`,
        };
      }

      const validBranches = payload.branches.filter(
        (b) => b.name.trim() && b.address.trim()
      );
      if (validBranches.length === 0) {
        return {
          ok: false,
          error: 'Minimal 1 cabang toko wajib diisi nama dan alamatnya.',
        };
      }

      const newStoreId = `store-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const usedCodes = new Set<string>();

      const createdBranches: BranchInfo[] = validBranches.map((b, idx) => {
        let code = (b.code?.trim() || `C${idx + 1}`)
          .toUpperCase()
          .replace(/\s+/g, '-');
        if (usedCodes.has(code)) {
          code = `C${idx + 1}`;
        }
        usedCodes.add(code);

        return {
          id: code,
          code,
          shortCode: code,
          name: b.name.trim(),
          address: b.address.trim(),
          phone: b.phone?.trim() || undefined,
          isMainBranch: idx === 0 ? true : Boolean(b.isMainBranch),
          isActive: true,
        };
      });

      const nextProfile: StoreProfile = {
        storeId: newStoreId,
        storeName: cleanStoreName,
        logoUrl: payload.logoUrl || '',
        ownerName: cleanOwnerName,
        ownerEmail: payload.ownerEmail.trim().toLowerCase() || cleanEmail,
        ownerPhone: payload.ownerPhone?.trim() || undefined,
      };

      const initialBranchSettings: Record<BranchId, BranchSettings> = {};
      for (const br of createdBranches) {
        initialBranchSettings[br.id] = { ...DEFAULT_BRANCH_SETTINGS };
      }

      const firstName = cleanOwnerName.split(/\s+/)[0] || cleanOwnerName;
      const newOwnerAccount: UserAccount = {
        id: `usr-owner-${Date.now()}`,
        storeId: newStoreId,
        username: cleanUsername,
        email: cleanEmail,
        password: payload.password,
        name: firstName,
        fullName: cleanOwnerName,
        role: 'admin',
        branchId: null,
        pin: '123456',
        demoLabel: `Owner ${cleanStoreName}`,
        isActive: true,
      };

      const newWorkspace: StoreSettingsWorkspace = {
        storeProfile: nextProfile,
        branches: createdBranches,
        branchSettings: initialBranchSettings,
        maxCustomAmount: 50_000,
        discountPresets: [],
        reviewFlags: [],
      };

      setWorkspacesByStoreId((prev) => {
        const nextMap = {
          ...prev,
          [newStoreId]: newWorkspace,
        };
        writeLocalJson(WORKSPACE_STORAGE_KEYS.SETTINGS_WORKSPACES, nextMap);
        return nextMap;
      });
      setAllUsers((prev) => {
        const nextUsers = [...prev, newOwnerAccount];
        writeLocalJson(WORKSPACE_STORAGE_KEYS.ALL_USERS, nextUsers);
        return nextUsers;
      });
      setActiveStoreIdState(newStoreId);
      writeLocalString(WORKSPACE_STORAGE_KEYS.ACTIVE_STORE_ID, newStoreId);

      return {
        ok: true,
        user: newOwnerAccount,
        mainBranchId: createdBranches[0].id,
      };
    },
    [allUsers, isStoreNameRegistered]
  );

  const addUser = useCallback(
    (input: CreateUserInput & { email?: string }) => {
      const cleanFullName = input.fullName.trim();
      const cleanUsername = input.username.trim().toLowerCase();
      const cleanEmail = input.email?.trim().toLowerCase() || undefined;
      const cleanPin = input.pin.replace(/\D/g, '');
      const assignedBranch: BranchId | null =
        input.role === 'admin'
          ? null
          : input.branchId ?? activeBranches[0]?.id ?? 'C1';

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
      if (allUsers.some((u) => u.username.toLowerCase() === cleanUsername)) {
        return {
          ok: false,
          error: `Username "${cleanUsername}" sudah digunakan.`,
        };
      }
      if (
        cleanEmail &&
        allUsers.some((u) => u.email?.toLowerCase() === cleanEmail)
      ) {
        return {
          ok: false,
          error: `Email "${cleanEmail}" sudah terdaftar.`,
        };
      }

      const pinCollision = users.find((u) => {
        if (u.pin !== cleanPin) return false;
        if (input.role === 'admin' || u.role === 'admin') return true;
        return u.branchId === assignedBranch;
      });

      if (pinCollision) {
        const scopeLabel = assignedBranch
          ? getBranchById(assignedBranch, branches).name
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
              assignedBranch
                ? getBranchById(assignedBranch, branches).code
                : ''
            }`;

      const created: UserAccount = {
        id: `usr-${Date.now()}`,
        storeId: activeStoreId,
        username: cleanUsername,
        email: cleanEmail,
        password: input.password,
        name: firstName,
        fullName: cleanFullName,
        role: input.role,
        branchId: assignedBranch,
        pin: cleanPin,
        demoLabel,
        isActive: true,
      };

      void authService.createUser({ ...input, storeId: activeStoreId }, users);
      setAllUsers((prev) => [...prev, created]);
      return { ok: true, user: created };
    },
    [allUsers, users, activeStoreId, activeBranches, branches]
  );

  const updateUser = useCallback(
    (userId: string, patch: UpdateUserInput) => {
      const target = users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Pengguna tidak ditemukan.' };

      const nextRole = patch.role ?? target.role;
      const nextBranchId =
        nextRole === 'admin'
          ? null
          : patch.branchId !== undefined
          ? patch.branchId
          : target.branchId ?? activeBranches[0]?.id ?? 'C1';

      if (target.role === 'admin' && target.isActive && nextRole !== 'admin') {
        const otherAdmin = users.some(
          (u) => u.id !== userId && u.role === 'admin' && u.isActive
        );
        if (!otherAdmin) {
          return {
            ok: false,
            error: 'Admin aktif terakhir tidak dapat diubah menjadi Kasir.',
          };
        }
      }

      const nextPin =
        patch.pin !== undefined ? patch.pin.replace(/\D/g, '') : target.pin;
      if (nextPin.length < 4 || nextPin.length > 6) {
        return { ok: false, error: 'PIN harus terdiri dari 4 sampai 6 digit.' };
      }

      const pinCollision = users.find((u) => {
        if (u.id === userId || u.pin !== nextPin) return false;
        if (nextRole === 'admin' || u.role === 'admin') return true;
        return u.branchId === nextBranchId;
      });
      if (pinCollision) {
        return {
          ok: false,
          error: `PIN ${nextPin} sudah digunakan oleh ${pinCollision.fullName}.`,
        };
      }

      if (
        patch.password !== undefined &&
        patch.password.length > 0 &&
        patch.password.length < 4
      ) {
        return { ok: false, error: 'Password baru minimal 4 karakter.' };
      }

      const nextFullName =
        patch.fullName !== undefined
          ? patch.fullName.trim() || target.fullName
          : target.fullName;

      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? {
                ...u,
                fullName: nextFullName,
                name: nextFullName.split(/\s+/)[0] || nextFullName,
                email:
                  patch.email !== undefined
                    ? patch.email.trim().toLowerCase() || undefined
                    : u.email,
                role: nextRole,
                branchId: nextBranchId,
                pin: nextPin,
                password:
                  patch.password && patch.password.length >= 4
                    ? patch.password
                    : u.password,
              }
            : u
        )
      );
      return { ok: true };
    },
    [users, activeBranches]
  );

  const deleteUser = useCallback(
    (userId: string, currentActorId?: string) => {
      const target = users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Pengguna tidak ditemukan.' };
      if (currentActorId && userId === currentActorId) {
        return {
          ok: false,
          error: 'Anda tidak dapat menghapus akun yang sedang digunakan.',
        };
      }
      if (target.role === 'admin' && target.isActive) {
        const otherActiveAdmin = users.some(
          (u) => u.id !== userId && u.role === 'admin' && u.isActive
        );
        if (!otherActiveAdmin) {
          return {
            ok: false,
            error: 'Admin aktif terakhir tidak dapat dihapus.',
          };
        }
      }
      setAllUsers((prev) => prev.filter((u) => u.id !== userId));
      return { ok: true };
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
      setAllUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, isActive: !u.isActive } : u))
      );
      return { ok: true };
    },
    [users]
  );

  const changeUserPassword = useCallback(
    (userId: string, currentPassword: string, newPassword: string) => {
      const target = allUsers.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Akun tidak ditemukan.' };
      if (target.password !== currentPassword) {
        return { ok: false, error: 'Password saat ini tidak sesuai.' };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: 'Password baru minimal 6 karakter.' };
      }
      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, password: newPassword } : u
        )
      );
      return { ok: true };
    },
    [allUsers]
  );

  const resetPasswordByIdentifier = useCallback(
    (identifier: string, newPassword: string) => {
      const cleaned = identifier.trim().toLowerCase();
      const target = allUsers.find(
        (u) =>
          u.username.toLowerCase() === cleaned ||
          u.email?.toLowerCase() === cleaned
      );
      if (!target) {
        return {
          ok: false,
          error: 'Username atau email tidak ditemukan di sistem.',
        };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: 'Password baru minimal 6 karakter.' };
      }
      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === target.id ? { ...u, password: newPassword } : u
        )
      );
      return { ok: true, user: target };
    },
    [allUsers]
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
      updateCurrentWorkspace((ws) => ({
        ...ws,
        branchSettings: {
          ...ws.branchSettings,
          [branchId]: {
            ...(ws.branchSettings[branchId] ?? DEFAULT_BRANCH_SETTINGS),
            receiptPaperSize,
          },
        },
      }));
    },
    [updateCurrentWorkspace]
  );

  const updateBranchDeviceSettings = useCallback(
    (branchId: BranchId, patch: Partial<BranchSettings>) => {
      void settingsService.updateBranchSettings(branchId, patch);
      updateCurrentWorkspace((ws) => ({
        ...ws,
        branchSettings: {
          ...ws.branchSettings,
          [branchId]: {
            ...(ws.branchSettings[branchId] ?? DEFAULT_BRANCH_SETTINGS),
            ...patch,
          },
        },
      }));
    },
    [updateCurrentWorkspace]
  );

  const updateMaxCustomAmount = useCallback(
    (amount: number) => {
      const nextAmount = Math.max(0, Math.round(amount));
      void settingsService.updateMaxCustomAmount(nextAmount);
      updateCurrentWorkspace((ws) => ({
        ...ws,
        maxCustomAmount: nextAmount,
      }));
    },
    [updateCurrentWorkspace]
  );

  const addDiscountPreset = useCallback(
    (preset: Omit<DiscountPreset, 'id' | 'isActive'>) => {
      const created: DiscountPreset = {
        ...preset,
        id: `disc-${Date.now()}`,
        isActive: true,
      };
      updateCurrentWorkspace((ws) => ({
        ...ws,
        discountPresets: [...ws.discountPresets, created],
      }));
    },
    [updateCurrentWorkspace]
  );

  const toggleDiscountPreset = useCallback(
    (presetId: string) => {
      updateCurrentWorkspace((ws) => ({
        ...ws,
        discountPresets: ws.discountPresets.map((d) =>
          d.id === presetId ? { ...d, isActive: !d.isActive } : d
        ),
      }));
    },
    [updateCurrentWorkspace]
  );

  const deleteDiscountPreset = useCallback(
    (presetId: string) => {
      updateCurrentWorkspace((ws) => ({
        ...ws,
        discountPresets: ws.discountPresets.filter((d) => d.id !== presetId),
      }));
    },
    [updateCurrentWorkspace]
  );

  const addReviewFlag = useCallback(
    (flag: Omit<AdminReviewFlag, 'id' | 'createdAt' | 'resolved'>) => {
      const next: AdminReviewFlag = {
        ...flag,
        id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: formatCurrentTimestamp(),
        resolved: false,
      };
      updateCurrentWorkspace((ws) => ({
        ...ws,
        reviewFlags: [next, ...ws.reviewFlags],
      }));
    },
    [updateCurrentWorkspace]
  );

  const appendReviewFlags = useCallback(
    (flags: AdminReviewFlag[]) => {
      if (flags.length === 0) return;
      updateCurrentWorkspace((ws) => ({
        ...ws,
        reviewFlags: [...flags, ...ws.reviewFlags],
      }));
    },
    [updateCurrentWorkspace]
  );

  const resolveReviewFlag = useCallback(
    (flagId: string) => {
      updateCurrentWorkspace((ws) => ({
        ...ws,
        reviewFlags: ws.reviewFlags.map((f) =>
          f.id === flagId ? { ...f, resolved: true } : f
        ),
      }));
    },
    [updateCurrentWorkspace]
  );

  return (
    <SettingsContext.Provider
      value={{
        activeStoreId,
        switchActiveStore,
        getStoreProfileById,
        getStoreBranchInfo,
        isStoreNameRegistered,
        storeProfile,
        updateStoreProfile,
        branches,
        activeBranches,
        getBranchInfo,
        addBranch,
        updateBranch,
        deleteBranch,
        registerNewStore,
        users,
        allUsers,
        branchSettings,
        maxCustomAmount,
        discountPresets,
        reviewFlags,
        addUser,
        updateUser,
        deleteUser,
        toggleUserActive,
        changeUserPassword,
        resetPasswordByIdentifier,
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
