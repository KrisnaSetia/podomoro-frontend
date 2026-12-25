import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DEMO_STORE_ID, getBranchById } from "@/src/data/accounts";
import {
  ACTIVATION_CODE_TTL_MS,
  isActivationCodeValid,
} from "@/src/domain/rbac";
import { authService, type CreateUserInput } from "@/src/services/authService";
import {
  settingsService,
  resolveReviewFlagApi,
} from "@/src/services/settingsService";
import type {
  BoundDevice,
  BranchId,
  BranchInfo,
  DeviceActivationCode,
  DeviceType,
  LocalDeviceBinding,
  PosBranchLock,
  UserAccount,
  UserRole,
} from "@/src/types/auth";
import type {
  AdminReviewFlag,
  BranchSettings,
  DiscountPreset,
  ReceiptPaperSize,
  StoreProfile,
} from "@/src/types/pos";
import { formatCurrentTimestamp } from "@/src/utils/posHelpers";
import {
  broadcastWorkspaceSync,
  readLocalJson,
  readLocalString,
  SYNC_CHANNEL_NAME,
  WORKSPACE_STORAGE_KEYS,
  writeLocalJson,
  writeLocalString,
  type PersistedSessionData,
} from "@/src/utils/workspaceStorage";

export interface BranchInput {
  code?: string;
  name: string;
  address: string;
  phone?: string;
  isMainBranch?: boolean;
  isActive?: boolean;
}

export interface RegisterNewStorePayload {
  authUserId?: string;
  username: string;
  email: string;
  password?: string;
  pin?: string;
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
  receiptPaperSize: "58mm",
  printerConnected: true,
  scannerConnected: true,
  receiptHeaderNote: "",
  receiptFooterNote: "Terima kasih telah berbelanja",
};

const INITIAL_REVIEW_FLAGS: AdminReviewFlag[] = [
  {
    id: "rev-trf-init-004",
    createdAt: "19 Nov 2026, 16:40",
    branchId: "C2",
    category: "transfer_shortage",
    title: "Catatan Stok Cabang 2",
    detail: "Contoh catatan tinjauan admin operasional cabang.",
    actorName: "Siti Rahmawati",
    reference: "REV-001",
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
  return rawName.trim().replace(/\s+/g, " ").toLowerCase();
}

function hydrateSettingsWorkspaces(): Record<string, StoreSettingsWorkspace> {
  const saved = readLocalJson<Record<string, StoreSettingsWorkspace>>(
    WORKSPACE_STORAGE_KEYS.SETTINGS_WORKSPACES,
  );
  if (saved && typeof saved === "object") {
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
    // Migrasi data lama: pastikan akun Owner demo tetap ber-role 'owner' dan akun Admin demo tersedia
    const migrated = saved.map((u) => {
      if (u.id === "usr-ahmad" && u.role === "admin") {
        return { ...u, role: "owner" as const, demoLabel: "Owner PODOMORO TK" };
      }
      return u;
    });
    const existingIds = new Set(migrated.map((u) => u.id));
    const missingDemo = demoUsers.filter((d) => !existingIds.has(d.id));
    return [...missingDemo, ...migrated];
  }
  return demoUsers;
}

function hydrateAllDevices(): BoundDevice[] {
  const saved = readLocalJson<BoundDevice[]>(WORKSPACE_STORAGE_KEYS.DEVICES);
  if (!Array.isArray(saved)) return [];
  return saved.map((d) => ({
    ...d,
    deviceType:
      d.deviceType === "owner_personal" ? "owner_personal" : "branch_pos",
  }));
}

function hydrateAllActivationCodes(): DeviceActivationCode[] {
  const saved = readLocalJson<DeviceActivationCode[]>(
    WORKSPACE_STORAGE_KEYS.ACTIVATION_CODES,
  );
  return Array.isArray(saved) ? saved : [];
}

const ACTIVATION_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateActivationCodeString(): string {
  let token = "";
  for (let i = 0; i < 6; i += 1) {
    token +=
      ACTIVATION_CODE_CHARS[
        Math.floor(Math.random() * ACTIVATION_CODE_CHARS.length)
      ];
  }
  return `PK-${token}`;
}

function hydrateInitialActiveStoreId(
  workspaces: Record<string, StoreSettingsWorkspace>,
  users: UserAccount[],
): string {
  const savedSession = readLocalJson<PersistedSessionData>(
    WORKSPACE_STORAGE_KEYS.SESSION,
  );
  if (savedSession?.userId) {
    const sessionUser = users.find(
      (u) => u.id === savedSession.userId && u.isActive,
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
  isStoreNameRegistered: (
    storeName: string,
    excludeStoreId?: string,
  ) => boolean;

  storeProfile: StoreProfile;
  updateStoreProfile: (patch: Partial<StoreProfile>) => void;
  branches: BranchInfo[];
  activeBranches: BranchInfo[];
  getBranchInfo: (branchId: BranchId) => BranchInfo;
  addBranch: (input: BranchInput) => {
    ok: boolean;
    error?: string;
    branch?: BranchInfo;
  };
  updateBranch: (
    branchId: BranchId,
    patch: Partial<BranchInput>,
  ) => { ok: boolean; error?: string };
  deleteBranch: (branchId: BranchId) => { ok: boolean; error?: string };
  registerNewStore: (payload: RegisterNewStorePayload) => {
    ok: boolean;
    error?: string;
    user?: UserAccount;
    mainBranchId?: BranchId;
  };

  users: UserAccount[];
  allUsers: UserAccount[];
  devices: BoundDevice[];
  allDevices: BoundDevice[];
  activationCodes: DeviceActivationCode[];
  findStoreByAuthOwner: (
    authUserId?: string | null,
    email?: string | null,
  ) => { storeId: string; owner: UserAccount } | null;
  linkAuthUserToDemoStore: (
    authUserId: string,
    email: string,
    fullName?: string | null,
  ) => { storeId: string; owner: UserAccount };
  createActivationCode: (
    branchId: BranchId,
    createdByName: string,
    deviceLabel?: string,
  ) => { ok: boolean; code?: DeviceActivationCode; error?: string };
  cancelActivationCode: (codeId: string) => void;
  redeemActivationCode: (
    rawCode: string,
    customDeviceName?: string,
  ) => { ok: boolean; binding?: LocalDeviceBinding; error?: string };
  registerBoundDevice: (params: {
    storeId: string;
    branchId: BranchId;
    deviceType?: DeviceType;
    deviceName: string;
    boundByLabel: string;
  }) => BoundDevice;
  getOwnerPersonalDeviceCount: (storeId?: string) => number;
  touchBoundDevice: (deviceId: string, activeUser?: UserAccount | null) => void;
  revokeBoundDevice: (deviceId: string) => { ok: boolean; error?: string };
  isDeviceRevoked: (deviceId: string) => boolean;
  branchSettings: Record<BranchId, BranchSettings>;
  maxCustomAmount: number;
  discountPresets: DiscountPreset[];
  reviewFlags: AdminReviewFlag[];
  addUser: (input: CreateUserInput & { email?: string }) => {
    ok: boolean;
    error?: string;
    user?: UserAccount;
  };
  updateUser: (
    userId: string,
    patch: UpdateUserInput,
  ) => { ok: boolean; error?: string };
  deleteUser: (
    userId: string,
    currentActorId?: string,
  ) => { ok: boolean; error?: string };
  toggleUserActive: (userId: string) => { ok: boolean; error?: string };
  changeUserPassword: (
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) => { ok: boolean; error?: string };
  resetPasswordByIdentifier: (
    identifier: string,
    newPassword: string,
  ) => { ok: boolean; error?: string; user?: UserAccount };
  findActiveUserByPin: (
    pin: string,
    branchId?: BranchId,
    loggedInUser?: UserAccount | null,
  ) => UserAccount | null;
  updateBranchPaperSize: (
    branchId: BranchId,
    paperSize: ReceiptPaperSize,
  ) => void;
  hydrateSettingsFromApi: (payload: {
    storeId: string;
    storeProfile?: StoreProfile;
    branches?: BranchInfo[];
    users?: UserAccount[];
    discountPresets?: DiscountPreset[];
    reviewFlags?: AdminReviewFlag[];
  }) => void;
  updateBranchDeviceSettings: (
    branchId: BranchId,
    patch: Partial<BranchSettings>,
  ) => void;
  updateMaxCustomAmount: (amount: number) => void;
  addDiscountPreset: (preset: Omit<DiscountPreset, "id" | "isActive">) => void;
  toggleDiscountPreset: (presetId: string) => void;
  deleteDiscountPreset: (presetId: string) => void;
  addReviewFlag: (
    flag: Omit<AdminReviewFlag, "id" | "createdAt" | "resolved">,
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
    hydrateAllUsers(),
  );

  const [allDevices, setAllDevices] = useState<BoundDevice[]>(() =>
    hydrateAllDevices(),
  );

  const [allActivationCodes, setAllActivationCodes] = useState<
    DeviceActivationCode[]
  >(() => hydrateAllActivationCodes());

  const [activeStoreIdState, setActiveStoreIdState] = useState<string>(() =>
    hydrateInitialActiveStoreId(workspacesByStoreId, allUsers),
  );

  const activeStoreId = workspacesByStoreId[activeStoreIdState]
    ? activeStoreIdState
    : DEMO_STORE_ID;

  // Simpan secara persisten ke localStorage setiap ada perubahan workspace, user, device, atau activeStoreId
  useEffect(() => {
    writeLocalJson(
      WORKSPACE_STORAGE_KEYS.SETTINGS_WORKSPACES,
      workspacesByStoreId,
    );
  }, [workspacesByStoreId]);

  useEffect(() => {
    writeLocalJson(WORKSPACE_STORAGE_KEYS.ALL_USERS, allUsers);
  }, [allUsers]);

  useEffect(() => {
    writeLocalJson(WORKSPACE_STORAGE_KEYS.DEVICES, allDevices);
  }, [allDevices]);

  useEffect(() => {
    writeLocalJson(WORKSPACE_STORAGE_KEYS.ACTIVATION_CODES, allActivationCodes);
  }, [allActivationCodes]);

  useEffect(() => {
    writeLocalString(WORKSPACE_STORAGE_KEYS.ACTIVE_STORE_ID, activeStoreId);
  }, [activeStoreId]);

  // Sinkronkan state perangkat, kode aktivasi, dan pengguna antar tab secara real-time
  useEffect(() => {
    if (typeof window === "undefined") return;

    const reloadDevices = () => setAllDevices(hydrateAllDevices());
    const reloadCodes = () =>
      setAllActivationCodes(hydrateAllActivationCodes());
    const reloadUsers = () => setAllUsers(hydrateAllUsers());

    const handleStorage = (e: StorageEvent) => {
      if (e.key === WORKSPACE_STORAGE_KEYS.DEVICES) reloadDevices();
      if (e.key === WORKSPACE_STORAGE_KEYS.ACTIVATION_CODES) reloadCodes();
      if (e.key === WORKSPACE_STORAGE_KEYS.ALL_USERS) reloadUsers();
    };

    window.addEventListener("storage", handleStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<{ topic?: string }>) => {
        if (event.data?.topic === "devices") reloadDevices();
        if (event.data?.topic === "activation_codes") reloadCodes();
        if (event.data?.topic === "users") reloadUsers();
      };
    }

    return () => {
      window.removeEventListener("storage", handleStorage);
      channel?.close();
    };
  }, []);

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
    [workspacesByStoreId],
  );

  const getStoreBranchInfo = useCallback(
    (storeId: string, branchId: BranchId): BranchInfo => {
      const targetBranches = workspacesByStoreId[storeId]?.branches ?? branches;
      return getBranchById(branchId, targetBranches);
    },
    [workspacesByStoreId, branches],
  );

  const isStoreNameRegistered = useCallback(
    (candidateName: string, excludeStoreId?: string): boolean => {
      const normalized = normalizeStoreNameKey(candidateName);
      if (!normalized) return false;
      return Object.values(workspacesByStoreId).some((ws) => {
        if (excludeStoreId && ws.storeProfile.storeId === excludeStoreId) {
          return false;
        }
        return normalizeStoreNameKey(ws.storeProfile.storeName) === normalized;
      });
    },
    [workspacesByStoreId],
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
    [activeStoreId],
  );

  const users = useMemo(
    () => allUsers.filter((u) => u.storeId === activeStoreId),
    [allUsers, activeStoreId],
  );

  const devices = useMemo(
    () => allDevices.filter((d) => d.storeId === activeStoreId && !d.revokedAt),
    [allDevices, activeStoreId],
  );

  const activationCodes = useMemo(
    () => allActivationCodes.filter((c) => c.storeId === activeStoreId),
    [allActivationCodes, activeStoreId],
  );

  const activeBranches = useMemo(
    () => branches.filter((b) => b.isActive !== false),
    [branches],
  );

  const getBranchInfo = useCallback(
    (branchId: BranchId): BranchInfo => getBranchById(branchId, branches),
    [branches],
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
    [updateCurrentWorkspace],
  );

  const addBranch = useCallback(
    (input: BranchInput) => {
      const cleanName = input.name.trim();
      const cleanAddress = input.address.trim();
      if (!cleanName || !cleanAddress) {
        return { ok: false, error: "Nama cabang dan alamat wajib diisi." };
      }

      const nextIndex = branches.length + 1;
      const rawCode = (input.code?.trim() || `C${nextIndex}`)
        .toUpperCase()
        .replace(/\s+/g, "-");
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
    [branches, updateCurrentWorkspace],
  );

  const updateBranch = useCallback(
    (branchId: BranchId, patch: Partial<BranchInput>) => {
      const target = branches.find((b) => b.id === branchId);
      if (!target) return { ok: false, error: "Cabang tidak ditemukan." };

      if (patch.isActive === false && target.isActive) {
        const otherActive = branches.some(
          (b) => b.id !== branchId && b.isActive,
        );
        if (!otherActive) {
          return {
            ok: false,
            error: "Minimal harus tersisa 1 cabang aktif.",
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
    [branches, updateCurrentWorkspace],
  );

  const deleteBranch = useCallback(
    (branchId: BranchId) => {
      const target = branches.find((b) => b.id === branchId);
      if (!target) return { ok: false, error: "Cabang tidak ditemukan." };

      const remainingActive = branches.filter(
        (b) => b.id !== branchId && b.isActive,
      );
      if (remainingActive.length === 0) {
        return {
          ok: false,
          error: "Minimal harus tersisa 1 cabang aktif di toko Anda.",
        };
      }

      updateCurrentWorkspace((ws) => {
        const filtered = ws.branches.filter((b) => b.id !== branchId);
        const normalized =
          target.isMainBranch && filtered.length > 0
            ? filtered.map((b, idx) =>
                idx === 0 ? { ...b, isMainBranch: true } : b,
              )
            : filtered;
        return { ...ws, branches: normalized };
      });

      return { ok: true };
    },
    [branches, updateCurrentWorkspace],
  );

  const registerNewStore = useCallback(
    (payload: RegisterNewStorePayload) => {
      const cleanUsername = payload.username.trim().toLowerCase();
      const cleanEmail = payload.email.trim().toLowerCase();
      const cleanOwnerName = payload.ownerName.trim();
      const cleanStoreName = payload.storeName.trim().replace(/\s+/g, " ");

      if (!cleanUsername || !cleanEmail || !cleanOwnerName || !cleanStoreName) {
        return { ok: false, error: "Lengkapi seluruh data pendaftaran wajib." };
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
        (b) => b.name.trim() && b.address.trim(),
      );
      if (validBranches.length === 0) {
        return {
          ok: false,
          error: "Minimal 1 cabang toko wajib diisi nama dan alamatnya.",
        };
      }

      const newStoreId = `store-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const usedCodes = new Set<string>();

      const createdBranches: BranchInfo[] = validBranches.map((b, idx) => {
        let code = (b.code?.trim() || `C${idx + 1}`)
          .toUpperCase()
          .replace(/\s+/g, "-");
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
        logoUrl: payload.logoUrl || "",
        ownerName: cleanOwnerName,
        ownerEmail: payload.ownerEmail.trim().toLowerCase() || cleanEmail,
        ownerPhone: payload.ownerPhone?.trim() || undefined,
      };

      const initialBranchSettings: Record<BranchId, BranchSettings> = {};
      for (const br of createdBranches) {
        initialBranchSettings[br.id] = { ...DEFAULT_BRANCH_SETTINGS };
      }

      const firstName = cleanOwnerName.split(/\s+/)[0] || cleanOwnerName;
      const cleanPin = (payload.pin ?? "123456").replace(/\D/g, "") || "123456";
      const newOwnerAccount: UserAccount = {
        id: `usr-owner-${Date.now()}`,
        storeId: newStoreId,
        authUserId: payload.authUserId,
        username: cleanUsername,
        email: cleanEmail,
        password: payload.password,
        name: firstName,
        fullName: cleanOwnerName,
        role: "owner",
        branchId: null,
        pin: cleanPin,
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
    [allUsers, isStoreNameRegistered],
  );

  const addUser = useCallback(
    (input: CreateUserInput & { email?: string }) => {
      if (input.role === "owner") {
        return {
          ok: false,
          error: "1 toko hanya boleh memiliki 1 akun Owner.",
        };
      }

      const cleanFullName = input.fullName.trim();
      const cleanUsername = input.username.trim().toLowerCase();
      const cleanPin = input.pin.replace(/\D/g, "");
      const assignedBranch: BranchId | null =
        input.role === "admin"
          ? null
          : (input.branchId ?? activeBranches[0]?.id ?? "C1");

      if (!cleanFullName || !cleanUsername) {
        return { ok: false, error: "Nama lengkap dan username wajib diisi." };
      }
      if (/\s/.test(cleanUsername)) {
        return { ok: false, error: "Username tidak boleh mengandung spasi." };
      }
      if (cleanPin.length < 4 || cleanPin.length > 6) {
        return {
          ok: false,
          error: "PIN harus terdiri dari 4 sampai 6 digit angka.",
        };
      }
      if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
        return {
          ok: false,
          error: `Username "${cleanUsername}" sudah digunakan di toko ini.`,
        };
      }

      const pinCollision = users.find((u) => {
        if (u.pin !== cleanPin) return false;
        if (
          input.role === "admin" ||
          u.role === "owner" ||
          u.role === "admin"
        ) {
          return true;
        }
        return u.branchId === assignedBranch;
      });

      if (pinCollision) {
        const scopeLabel = assignedBranch
          ? getBranchById(assignedBranch, branches).name
          : "semua cabang";
        return {
          ok: false,
          error: `PIN ${cleanPin} sudah digunakan oleh ${pinCollision.fullName} di ${scopeLabel}. Gunakan PIN lain.`,
        };
      }

      const firstName = cleanFullName.split(/\s+/)[0] || cleanFullName;
      const demoLabel =
        input.role === "admin"
          ? "Admin Pusat"
          : `Kasir ${
              assignedBranch ? getBranchById(assignedBranch, branches).code : ""
            }`;

      const created: UserAccount = {
        id: `usr-${Date.now()}`,
        storeId: activeStoreId,
        username: cleanUsername,
        name: firstName,
        fullName: cleanFullName,
        role: input.role,
        branchId: assignedBranch,
        pin: cleanPin,
        demoLabel,
        isActive: true,
      };

      void authService.createUser({ ...input, storeId: activeStoreId }, users);
      setAllUsers((prev) => {
        const next = [...prev, created];
        writeLocalJson(WORKSPACE_STORAGE_KEYS.ALL_USERS, next);
        return next;
      });
      broadcastWorkspaceSync("users");
      return { ok: true, user: created };
    },
    [users, activeStoreId, activeBranches, branches],
  );

  const updateUser = useCallback(
    (userId: string, patch: UpdateUserInput) => {
      const target = users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: "Pengguna tidak ditemukan." };

      const nextRole =
        target.role === "owner" ? "owner" : (patch.role ?? target.role);
      if (target.role !== "owner" && nextRole === "owner") {
        return {
          ok: false,
          error: "1 toko hanya boleh memiliki 1 akun Owner.",
        };
      }

      const nextBranchId =
        nextRole === "owner" || nextRole === "admin"
          ? null
          : patch.branchId !== undefined
            ? patch.branchId
            : (target.branchId ?? activeBranches[0]?.id ?? "C1");

      const nextPin =
        patch.pin !== undefined ? patch.pin.replace(/\D/g, "") : target.pin;
      if (nextPin.length < 4 || nextPin.length > 6) {
        return { ok: false, error: "PIN harus terdiri dari 4 sampai 6 digit." };
      }

      const pinCollision = users.find((u) => {
        if (u.id === userId || u.pin !== nextPin) return false;
        if (
          nextRole === "owner" ||
          nextRole === "admin" ||
          u.role === "owner" ||
          u.role === "admin"
        ) {
          return true;
        }
        return u.branchId === nextBranchId;
      });
      if (pinCollision) {
        return {
          ok: false,
          error: `PIN ${nextPin} sudah digunakan oleh ${pinCollision.fullName}.`,
        };
      }

      const nextFullName =
        patch.fullName !== undefined
          ? patch.fullName.trim() || target.fullName
          : target.fullName;

      setAllUsers((prev) => {
        const next = prev.map((u) =>
          u.id === userId
            ? {
                ...u,
                fullName: nextFullName,
                name: nextFullName.split(/\s+/)[0] || nextFullName,
                role: nextRole,
                branchId: nextBranchId,
                pin: nextPin,
              }
            : u,
        );
        writeLocalJson(WORKSPACE_STORAGE_KEYS.ALL_USERS, next);
        return next;
      });
      broadcastWorkspaceSync("users");
      return { ok: true };
    },
    [users, activeBranches],
  );

  const deleteUser = useCallback(
    (userId: string, currentActorId?: string) => {
      const target = users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: "Pengguna tidak ditemukan." };
      if (target.role === "owner") {
        return {
          ok: false,
          error: "Akun Owner tidak dapat dihapus.",
        };
      }
      if (currentActorId && userId === currentActorId) {
        return {
          ok: false,
          error: "Anda tidak dapat menghapus akun yang sedang digunakan.",
        };
      }
      setAllUsers((prev) => {
        const next = prev.filter((u) => u.id !== userId);
        writeLocalJson(WORKSPACE_STORAGE_KEYS.ALL_USERS, next);
        return next;
      });
      broadcastWorkspaceSync("users");
      return { ok: true };
    },
    [users],
  );

  const toggleUserActive = useCallback(
    (userId: string) => {
      const target = users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: "Pengguna tidak ditemukan." };

      if (target.role === "owner") {
        return {
          ok: false,
          error: "Akun Owner tidak dapat dinonaktifkan.",
        };
      }

      void authService.toggleUserActive(userId, users);
      setAllUsers((prev) => {
        const next = prev.map((u) =>
          u.id === userId ? { ...u, isActive: !u.isActive } : u,
        );
        writeLocalJson(WORKSPACE_STORAGE_KEYS.ALL_USERS, next);
        return next;
      });
      broadcastWorkspaceSync("users");
      return { ok: true };
    },
    [users],
  );

  const changeUserPassword = useCallback(
    (userId: string, currentPassword: string, newPassword: string) => {
      const target = allUsers.find((u) => u.id === userId);
      if (!target) return { ok: false, error: "Akun tidak ditemukan." };
      if (target.password !== currentPassword) {
        return { ok: false, error: "Password saat ini tidak sesuai." };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: "Password baru minimal 6 karakter." };
      }
      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, password: newPassword } : u,
        ),
      );
      return { ok: true };
    },
    [allUsers],
  );

  const resetPasswordByIdentifier = useCallback(
    (identifier: string, newPassword: string) => {
      const cleaned = identifier.trim().toLowerCase();
      const target = allUsers.find(
        (u) =>
          u.username.toLowerCase() === cleaned ||
          u.email?.toLowerCase() === cleaned,
      );
      if (!target) {
        return {
          ok: false,
          error: "Username atau email tidak ditemukan di sistem.",
        };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: "Password baru minimal 6 karakter." };
      }
      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === target.id ? { ...u, password: newPassword } : u,
        ),
      );
      return { ok: true, user: target };
    },
    [allUsers],
  );

  const findActiveUserByPin = useCallback(
    (
      pin: string,
      branchId?: BranchId,
      loggedInUser?: UserAccount | null,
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
          (u.role === "owner" ||
            u.role === "admin" ||
            !branchId ||
            u.branchId === branchId),
      );
      if (exactMatch) return exactMatch;

      return users.find((u) => u.isActive && u.pin === cleaned) ?? null;
    },
    [users],
  );

  const findStoreByAuthOwner = useCallback(
    (
      authUserId?: string | null,
      email?: string | null,
    ): { storeId: string; owner: UserAccount } | null => {
      const normalizedEmail = email?.trim().toLowerCase();
      if (authUserId) {
        const byAuthId = allUsers.find(
          (u) =>
            u.role === "owner" && u.isActive && u.authUserId === authUserId,
        );
        if (byAuthId && workspacesByStoreId[byAuthId.storeId]) {
          return { storeId: byAuthId.storeId, owner: byAuthId };
        }
      }
      if (normalizedEmail) {
        const byEmail = allUsers.find(
          (u) =>
            u.role === "owner" &&
            u.isActive &&
            u.email?.toLowerCase() === normalizedEmail,
        );
        if (byEmail && workspacesByStoreId[byEmail.storeId]) {
          return { storeId: byEmail.storeId, owner: byEmail };
        }
      }
      return null;
    },
    [allUsers, workspacesByStoreId],
  );

  const linkAuthUserToDemoStore = useCallback(
    (
      authUserId: string,
      email: string,
      fullName?: string | null,
    ): { storeId: string; owner: UserAccount } => {
      const cleanEmail = email.trim().toLowerCase();
      const existingDemoOwner = allUsers.find(
        (u) => u.storeId === DEMO_STORE_ID && u.role === "owner",
      );
      const nextOwnerName =
        fullName?.trim() || existingDemoOwner?.fullName || "Owner PODOMORO TK";
      const firstName = nextOwnerName.split(/\s+/)[0] || nextOwnerName;

      const updatedOwner: UserAccount = existingDemoOwner
        ? {
            ...existingDemoOwner,
            authUserId,
            email: cleanEmail || existingDemoOwner.email,
            fullName: nextOwnerName,
            name: firstName,
            isActive: true,
          }
        : {
            id: "usr-ahmad",
            storeId: DEMO_STORE_ID,
            authUserId,
            username: "ahmad",
            email: cleanEmail,
            name: firstName,
            fullName: nextOwnerName,
            role: "owner",
            branchId: null,
            pin: "123456",
            demoLabel: "Owner PODOMORO TK",
            isActive: true,
          };

      setAllUsers((prev) => {
        const hasOwner = prev.some((u) => u.id === updatedOwner.id);
        const next = hasOwner
          ? prev.map((u) => (u.id === updatedOwner.id ? updatedOwner : u))
          : [updatedOwner, ...prev];
        writeLocalJson(WORKSPACE_STORAGE_KEYS.ALL_USERS, next);
        return next;
      });
      broadcastWorkspaceSync("users");

      return { storeId: DEMO_STORE_ID, owner: updatedOwner };
    },
    [allUsers],
  );

  const registerBoundDevice = useCallback(
    (params: {
      storeId: string;
      branchId: BranchId;
      deviceType?: DeviceType;
      deviceName: string;
      boundByLabel: string;
    }): BoundDevice => {
      const now = new Date().toISOString();
      const deviceType: DeviceType = params.deviceType ?? "branch_pos";
      const created: BoundDevice = {
        id: `dev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        storeId: params.storeId,
        branchId: params.branchId,
        deviceType,
        name:
          params.deviceName.trim() ||
          (deviceType === "owner_personal"
            ? "Perangkat Pribadi Owner"
            : `Perangkat ${params.branchId}`),
        boundAt: now,
        lastActiveAt: now,
        boundByLabel: params.boundByLabel,
        activeUserId: null,
        activeUserName: null,
        revokedAt: null,
      };
      setAllDevices((prev) => {
        const next = [created, ...prev];
        writeLocalJson(WORKSPACE_STORAGE_KEYS.DEVICES, next);
        return next;
      });
      broadcastWorkspaceSync("devices");
      return created;
    },
    [],
  );

  const getOwnerPersonalDeviceCount = useCallback(
    (storeId?: string): number => {
      const targetStoreId = storeId ?? activeStoreId;
      const latest = hydrateAllDevices();
      return latest.filter(
        (d) =>
          d.storeId === targetStoreId &&
          !d.revokedAt &&
          d.deviceType === "owner_personal",
      ).length;
    },
    [activeStoreId],
  );

  const touchBoundDevice = useCallback(
    (deviceId: string, activeUser?: UserAccount | null) => {
      if (!deviceId) return;
      const now = new Date().toISOString();
      setAllDevices((prev) => {
        const target = prev.find((d) => d.id === deviceId && !d.revokedAt);
        if (!target) return prev;
        const next = prev.map((d) =>
          d.id === deviceId
            ? {
                ...d,
                lastActiveAt: now,
                activeUserId:
                  activeUser === undefined
                    ? d.activeUserId
                    : (activeUser?.id ?? null),
                activeUserName:
                  activeUser === undefined
                    ? d.activeUserName
                    : (activeUser?.fullName ?? null),
              }
            : d,
        );
        writeLocalJson(WORKSPACE_STORAGE_KEYS.DEVICES, next);
        return next;
      });
    },
    [],
  );

  const createActivationCode = useCallback(
    (branchId: BranchId, createdByName: string, deviceLabel?: string) => {
      const branchExists = activeBranches.some((b) => b.id === branchId);
      if (!branchExists) {
        return { ok: false, error: "Cabang tujuan tidak ditemukan." };
      }

      const now = Date.now();
      const created: DeviceActivationCode = {
        id: `act-${now}-${Math.random().toString(36).slice(2, 6)}`,
        code: generateActivationCodeString(),
        storeId: activeStoreId,
        branchId,
        deviceLabel: deviceLabel?.trim() || undefined,
        createdAt: now,
        expiresAt: now + ACTIVATION_CODE_TTL_MS,
        createdByName,
        usedAt: null,
      };

      setAllActivationCodes((prev) => {
        const next = [created, ...prev];
        writeLocalJson(WORKSPACE_STORAGE_KEYS.ACTIVATION_CODES, next);
        return next;
      });
      broadcastWorkspaceSync("activation_codes");
      return { ok: true, code: created };
    },
    [activeBranches, activeStoreId],
  );

  const cancelActivationCode = useCallback((codeId: string) => {
    setAllActivationCodes((prev) => {
      const next = prev.filter((c) => c.id !== codeId);
      writeLocalJson(WORKSPACE_STORAGE_KEYS.ACTIVATION_CODES, next);
      return next;
    });
    broadcastWorkspaceSync("activation_codes");
  }, []);

  const redeemActivationCode = useCallback(
    (rawCode: string, customDeviceName?: string) => {
      const normalized = rawCode.trim().toUpperCase();
      if (!normalized) {
        return { ok: false, error: "Masukkan kode aktivasi terlebih dahulu." };
      }

      const latestCodes = hydrateAllActivationCodes();
      const target = latestCodes.find(
        (c) => c.code.toUpperCase() === normalized,
      );
      if (!target) {
        return {
          ok: false,
          error:
            "Kode aktivasi tidak ditemukan. Periksa kembali kode dari Owner.",
        };
      }

      const check = isActivationCodeValid(target, Date.now());
      if (!check.ok) {
        return {
          ok: false,
          error:
            check.reason === "used"
              ? "Kode aktivasi ini sudah pernah digunakan."
              : "Kode aktivasi sudah kedaluwarsa (berlaku 10 menit). Minta kode baru ke Owner.",
        };
      }

      const branchInfo = getStoreBranchInfo(target.storeId, target.branchId);
      const finalName =
        customDeviceName?.trim() ||
        target.deviceLabel ||
        `Perangkat ${branchInfo.shortCode}`;

      const device = registerBoundDevice({
        storeId: target.storeId,
        branchId: target.branchId,
        deviceType: "branch_pos",
        deviceName: finalName,
        boundByLabel: `Kode Aktivasi (${target.createdByName})`,
      });

      const now = Date.now();
      setAllActivationCodes((prev) => {
        const base = prev.length > 0 ? prev : latestCodes;
        const next = base.map((c) =>
          c.id === target.id
            ? { ...c, usedAt: now, usedByDeviceId: device.id }
            : c,
        );
        writeLocalJson(WORKSPACE_STORAGE_KEYS.ACTIVATION_CODES, next);
        return next;
      });
      broadcastWorkspaceSync("activation_codes");

      const binding: LocalDeviceBinding = {
        deviceId: device.id,
        storeId: target.storeId,
        branchId: target.branchId,
        deviceType: "branch_pos",
        deviceName: device.name,
        boundAt: device.boundAt,
      };

      return { ok: true, binding };
    },
    [getStoreBranchInfo, registerBoundDevice],
  );

  const revokeBoundDevice = useCallback((deviceId: string) => {
    const now = new Date().toISOString();
    let found = false;
    setAllDevices((prev) => {
      const next = prev.map((d) => {
        if (d.id === deviceId && !d.revokedAt) {
          found = true;
          return {
            ...d,
            revokedAt: now,
            activeUserId: null,
            activeUserName: null,
          };
        }
        return d;
      });
      writeLocalJson(WORKSPACE_STORAGE_KEYS.DEVICES, next);
      return next;
    });

    if (!found) {
      return { ok: false, error: "Perangkat aktif tidak ditemukan." };
    }

    // Hapus lock POS yang dipegang oleh perangkat yang di-revoke
    const currentLocks =
      readLocalJson<Record<string, PosBranchLock>>(
        WORKSPACE_STORAGE_KEYS.POS_LOCKS,
      ) ?? {};
    let lockChanged = false;
    const nextLocks: Record<string, PosBranchLock> = {};
    for (const [k, lock] of Object.entries(currentLocks)) {
      if (lock.deviceId === deviceId) {
        lockChanged = true;
      } else {
        nextLocks[k] = lock;
      }
    }
    if (lockChanged) {
      writeLocalJson(WORKSPACE_STORAGE_KEYS.POS_LOCKS, nextLocks);
      broadcastWorkspaceSync("pos_locks");
    }

    broadcastWorkspaceSync("devices");
    return { ok: true };
  }, []);

  const isDeviceRevoked = useCallback(
    (deviceId: string): boolean => {
      const target = allDevices.find((d) => d.id === deviceId);
      if (!target) return false;
      return Boolean(target.revokedAt);
    },
    [allDevices],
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
    [updateCurrentWorkspace],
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
    [updateCurrentWorkspace],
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
    [updateCurrentWorkspace],
  );

  const addDiscountPreset = useCallback(
    (preset: Omit<DiscountPreset, "id" | "isActive">) => {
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
    [updateCurrentWorkspace],
  );

  const toggleDiscountPreset = useCallback(
    (presetId: string) => {
      updateCurrentWorkspace((ws) => ({
        ...ws,
        discountPresets: ws.discountPresets.map((d) =>
          d.id === presetId ? { ...d, isActive: !d.isActive } : d,
        ),
      }));
    },
    [updateCurrentWorkspace],
  );

  const deleteDiscountPreset = useCallback(
    (presetId: string) => {
      updateCurrentWorkspace((ws) => ({
        ...ws,
        discountPresets: ws.discountPresets.filter((d) => d.id !== presetId),
      }));
    },
    [updateCurrentWorkspace],
  );

  const addReviewFlag = useCallback(
    (flag: Omit<AdminReviewFlag, "id" | "createdAt" | "resolved">) => {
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
    [updateCurrentWorkspace],
  );

  const appendReviewFlags = useCallback(
    (flags: AdminReviewFlag[]) => {
      if (flags.length === 0) return;
      updateCurrentWorkspace((ws) => ({
        ...ws,
        reviewFlags: [...flags, ...ws.reviewFlags],
      }));
    },
    [updateCurrentWorkspace],
  );

  const resolveReviewFlag = useCallback(
    (flagId: string) => {
      void resolveReviewFlagApi(flagId).catch(() => {});
      updateCurrentWorkspace((ws) => ({
        ...ws,
        reviewFlags: ws.reviewFlags.map((f) =>
          f.id === flagId ? { ...f, resolved: true } : f,
        ),
      }));
    },
    [updateCurrentWorkspace],
  );

  const hydrateSettingsFromApi = useCallback(
    (payload: {
      storeId: string;
      storeProfile?: StoreProfile;
      branches?: BranchInfo[];
      users?: UserAccount[];
      discountPresets?: DiscountPreset[];
      reviewFlags?: AdminReviewFlag[];
    }) => {
      const targetId = payload.storeId;
      if (!targetId) return;

      setWorkspacesByStoreId((prev) => {
        const base: StoreSettingsWorkspace = prev[targetId] ?? {
          storeProfile: payload.storeProfile ?? {
            storeId: targetId,
            storeName: "Toko PurnaKas",
            ownerName: "",
            ownerEmail: "",
          },
          branches: payload.branches ?? [],
          branchSettings: {},
          maxCustomAmount: 50_000,
          discountPresets: payload.discountPresets ?? [],
          reviewFlags: payload.reviewFlags ?? [],
        };

        return {
          ...prev,
          [targetId]: {
            ...base,
            ...(payload.storeProfile
              ? { storeProfile: payload.storeProfile }
              : {}),
            ...(payload.branches ? { branches: payload.branches } : {}),
            ...(payload.discountPresets
              ? { discountPresets: payload.discountPresets }
              : {}),
            ...(payload.reviewFlags
              ? { reviewFlags: payload.reviewFlags }
              : {}),
          },
        };
      });

      if (payload.users) {
        setAllUsers((prev) => {
          const otherStoreUsers = prev.filter((u) => u.storeId !== targetId);
          return [...otherStoreUsers, ...payload.users!];
        });
      }
    },
    [],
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
        devices,
        allDevices,
        activationCodes,
        findStoreByAuthOwner,
        linkAuthUserToDemoStore,
        createActivationCode,
        cancelActivationCode,
        redeemActivationCode,
        registerBoundDevice,
        getOwnerPersonalDeviceCount,
        touchBoundDevice,
        revokeBoundDevice,
        isDeviceRevoked,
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
        hydrateSettingsFromApi,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings harus digunakan di dalam SettingsProvider");
  }
  return ctx;
}
