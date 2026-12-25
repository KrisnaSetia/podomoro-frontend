import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ApiClientError,
  getAuthToken,
  getDeviceToken,
  registerAuthErrorHandler,
  setAuthToken,
  setDeviceToken,
} from "@/src/services/apiClient";
import { logoutApi } from "@/src/services/authService";
import {
  acquirePosLockApi,
  heartbeatPosLockApi,
  listPosLocksApi,
  releasePosLockApi,
} from "@/src/services/posLockService";
import { supabase } from "@/src/services/supabaseClient";
import { useSettings } from "@/src/context/SettingsContext";
import { PLATFORM_INFO } from "@/src/data/accounts";
import { canSwitchPosBranch } from "@/src/domain/rbac";
import { useUiFeedback } from "@/src/context/UiFeedbackContext";
import type {
  BranchId,
  LocalDeviceBinding,
  PosBranchLock,
  UserAccount,
} from "@/src/types/auth";
import {
  readLocalJson,
  WORKSPACE_STORAGE_KEYS,
  writeLocalJson,
  type PersistedSessionData,
} from "@/src/utils/workspaceStorage";

const SESSION_USER_KEY = "purnakas_current_user_v1";
const POS_HEARTBEAT_INTERVAL_MS = 25_000;

function isValidBranchId(value: string | null | undefined): value is BranchId {
  return Boolean(value && value.trim().length > 0);
}

function hydrateInitialSession(): PersistedSessionData {
  const saved = readLocalJson<PersistedSessionData>(
    WORKSPACE_STORAGE_KEYS.SESSION,
  );
  if (saved && typeof saved === "object") {
    return {
      userId: typeof saved.userId === "string" ? saved.userId : null,
      storeId: typeof saved.storeId === "string" ? saved.storeId : null,
      activePosBranchId: isValidBranchId(saved.activePosBranchId)
        ? saved.activePosBranchId
        : "",
      isOnline: typeof saved.isOnline === "boolean" ? saved.isOnline : true,
    };
  }
  return {
    userId: null,
    storeId: null,
    activePosBranchId: "",
    isOnline: true,
  };
}

function hydrateDeviceBinding(): LocalDeviceBinding | null {
  if (!getDeviceToken()) return null;
  const saved = readLocalJson<LocalDeviceBinding>(
    WORKSPACE_STORAGE_KEYS.DEVICE_BINDING,
  );
  if (
    saved &&
    typeof saved === "object" &&
    typeof saved.deviceId === "string" &&
    typeof saved.storeId === "string" &&
    typeof saved.branchId === "string"
  ) {
    return {
      ...saved,
      deviceType:
        saved.deviceType === "owner_personal" ? "owner_personal" : "branch_pos",
    };
  }
  return null;
}

function hydrateCurrentUser(): UserAccount | null {
  if (!getDeviceToken() || !getAuthToken()) return null;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserAccount;
    if (
      parsed &&
      typeof parsed.id === "string" &&
      typeof parsed.role === "string"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function persistCurrentUser(user: UserAccount | null): void {
  if (typeof window === "undefined") return;
  try {
    if (user) {
      window.sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(SESSION_USER_KEY);
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

interface SessionContextValue {
  deviceBinding: LocalDeviceBinding | null;
  isDeviceBound: boolean;
  currentUser: UserAccount | null;
  isAuthenticated: boolean;
  isOnline: boolean;
  activePosBranchId: BranchId;
  bindDevice: (binding: LocalDeviceBinding) => void;
  unbindDevice: () => void;
  login: (user: UserAccount) => void;
  logoutAccount: () => void;
  logout: () => void;
  setOnline: (online: boolean) => void;
  toggleOnline: () => void;
  setActivePosBranchId: (branchId: BranchId) => void;
  refreshPosLocks: () => Promise<void>;
  getBranchPosLock: (branchId: BranchId) => PosBranchLock | null;
  isBranchPosLockedByOther: (branchId: BranchId) => boolean;
  acquirePosLock: (
    branchId: BranchId,
  ) => Promise<{ ok: boolean; error?: string; lockedBy?: PosBranchLock }>;
  releasePosLock: (branchId?: BranchId) => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const { showToast } = useUiFeedback();
  const {
    activeBranches,
    activeStoreId,
    storeProfile,
    switchActiveStore,
    touchBoundDevice,
  } = useSettings();

  const [initialSession] = useState<PersistedSessionData>(() =>
    hydrateInitialSession(),
  );
  const [deviceBinding, setDeviceBinding] = useState<LocalDeviceBinding | null>(
    () => hydrateDeviceBinding(),
  );
  const [posLocks, setPosLocks] = useState<Record<string, PosBranchLock>>({});
  const [heldPosBranchId, setHeldPosBranchId] = useState<BranchId | null>(null);

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    hydrateCurrentUser(),
  );
  const [isOnline, setIsOnlineState] = useState<boolean>(
    initialSession.isOnline,
  );
  const [activePosBranchIdState, setActivePosBranchIdState] =
    useState<BranchId>(
      deviceBinding?.branchId ?? initialSession.activePosBranchId,
    );

  const authErrorHandlingRef = useRef(false);
  const heldBranchRef = useRef<BranchId | null>(null);
  heldBranchRef.current = heldPosBranchId;

  // Sinkronkan activeStoreId dengan perangkat terikat atau user yang login
  useEffect(() => {
    const targetStoreId = currentUser?.storeId ?? deviceBinding?.storeId;
    if (targetStoreId && targetStoreId !== activeStoreId) {
      switchActiveStore(targetStoreId);
    }
  }, [currentUser, deviceBinding, activeStoreId, switchActiveStore]);

  const activePosBranchId = useMemo<BranchId>(() => {
    if (deviceBinding && currentUser && !canSwitchPosBranch(currentUser.role)) {
      return deviceBinding.branchId;
    }
    if (activeBranches.some((b) => b.id === activePosBranchIdState)) {
      return activePosBranchIdState;
    }
    if (deviceBinding) {
      return deviceBinding.branchId;
    }
    return activeBranches[0]?.id ?? activePosBranchIdState;
  }, [deviceBinding, currentUser, activeBranches, activePosBranchIdState]);

  // Persistensi metadata sesi lokal
  useEffect(() => {
    writeLocalJson<PersistedSessionData>(WORKSPACE_STORAGE_KEYS.SESSION, {
      userId: currentUser ? currentUser.id : null,
      storeId: deviceBinding?.storeId ?? currentUser?.storeId ?? activeStoreId,
      activePosBranchId,
      isOnline,
    });
  }, [currentUser, deviceBinding, activeStoreId, activePosBranchId, isOnline]);

  useEffect(() => {
    if (deviceBinding) {
      writeLocalJson(WORKSPACE_STORAGE_KEYS.DEVICE_BINDING, deviceBinding);
    } else if (typeof window !== "undefined") {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEYS.DEVICE_BINDING);
    }
  }, [deviceBinding]);

  // Sinkronkan judul tab browser
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (deviceBinding && storeProfile.storeName) {
      document.title = `${storeProfile.storeName} · ${PLATFORM_INFO.name}`;
    } else {
      document.title = `${PLATFORM_INFO.name} — ${PLATFORM_INFO.tagline}`;
    }
  }, [deviceBinding, storeProfile.storeName]);

  // Sinkronkan deviceBinding bila berubah dari tab lain
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === WORKSPACE_STORAGE_KEYS.DEVICE_BINDING ||
        e.key === "purnakas_device_token"
      ) {
        setDeviceBinding(hydrateDeviceBinding());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Ambil daftar POS lock aktif dari server
  const refreshPosLocks = useCallback(async () => {
    if (!getAuthToken() || !isOnline) return;
    try {
      const locks = await listPosLocksApi();
      const map: Record<string, PosBranchLock> = {};
      for (const lock of locks) {
        map[lock.branchId] = lock;
      }
      setPosLocks(map);
    } catch {
      // Abaikan jika offline / gagal sementara
    }
  }, [isOnline]);

  useEffect(() => {
    if (currentUser && deviceBinding && isOnline) {
      void refreshPosLocks();
    }
  }, [currentUser, deviceBinding, isOnline, refreshPosLocks]);

  // Heartbeat server-side setiap 25 detik selama sesi memegang POS lock
  useEffect(() => {
    if (!heldPosBranchId || !currentUser || !isOnline) return;

    const timer = window.setInterval(() => {
      void heartbeatPosLockApi(heldPosBranchId)
        .then((lock) => {
          setPosLocks((prev) => ({ ...prev, [lock.branchId]: lock }));
        })
        .catch(() => {
          // Jika offline sementara, biarkan retry pada interval berikutnya
        });
    }, POS_HEARTBEAT_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [heldPosBranchId, currentUser, isOnline]);

  // Global Interceptor 401 DEVICE_REVOKED & 401 UNAUTHORIZED
  useEffect(() => {
    registerAuthErrorHandler((code) => {
      if (authErrorHandlingRef.current) return;
      authErrorHandlingRef.current = true;
      setHeldPosBranchId(null);
      setPosLocks({});

      if (code === "DEVICE_REVOKED") {
        setCurrentUser(null);
        persistCurrentUser(null);
        setDeviceBinding(null);
        setAuthToken(null);
        setDeviceToken(null);
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(WORKSPACE_STORAGE_KEYS.DEVICE_BINDING);
        }
        void supabase.auth.signOut().catch(() => {});
        showToast(
          "warning",
          "Koneksi perangkat ini telah diputus oleh Owner. Silakan aktifkan ulang untuk melanjutkan.",
          "Perangkat Diputus",
        );
      } else if (code === "UNAUTHORIZED") {
        setCurrentUser(null);
        persistCurrentUser(null);
        setAuthToken(null);
        showToast(
          "warning",
          "Sesi login Anda telah berakhir. Silakan login kembali menggunakan PIN.",
          "Sesi Berakhir",
        );
      }

      window.setTimeout(() => {
        authErrorHandlingRef.current = false;
      }, 600);
    });

    return () => {
      registerAuthErrorHandler(null);
    };
  }, [showToast]);

  const setActivePosBranchId = useCallback((branchId: BranchId) => {
    setActivePosBranchIdState(branchId);
  }, []);

  const bindDevice = useCallback(
    (binding: LocalDeviceBinding) => {
      switchActiveStore(binding.storeId);
      setDeviceBinding(binding);
      setActivePosBranchIdState(binding.branchId);
      writeLocalJson(WORKSPACE_STORAGE_KEYS.DEVICE_BINDING, binding);
    },
    [switchActiveStore],
  );

  const releasePosLock = useCallback(async (branchId?: BranchId) => {
    const targetBranch = branchId ?? heldBranchRef.current ?? undefined;
    setHeldPosBranchId(null);
    if (targetBranch) {
      setPosLocks((prev) => {
        const next = { ...prev };
        delete next[targetBranch];
        return next;
      });
    }
    if (!getAuthToken()) return;
    try {
      await releasePosLockApi(targetBranch);
    } catch {
      // Abaikan jika sudah terlepas di server / offline
    }
  }, []);

  const unbindDevice = useCallback(() => {
    void releasePosLock();
    if (deviceBinding) {
      touchBoundDevice(deviceBinding.deviceId, null);
    }
    setCurrentUser(null);
    persistCurrentUser(null);
    setDeviceBinding(null);
    setAuthToken(null);
    setDeviceToken(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEYS.DEVICE_BINDING);
    }
    void supabase.auth.signOut().catch(() => {});
  }, [releasePosLock, deviceBinding, touchBoundDevice]);

  const login = useCallback(
    (user: UserAccount) => {
      switchActiveStore(user.storeId);
      setCurrentUser(user);
      persistCurrentUser(user);
      const nextBranch =
        deviceBinding && !canSwitchPosBranch(user.role)
          ? deviceBinding.branchId
          : (user.branchId ??
            deviceBinding?.branchId ??
            activePosBranchIdState);
      setActivePosBranchIdState(nextBranch);
      if (deviceBinding) {
        touchBoundDevice(deviceBinding.deviceId, user);
      }
      writeLocalJson<PersistedSessionData>(WORKSPACE_STORAGE_KEYS.SESSION, {
        userId: user.id,
        storeId: user.storeId,
        activePosBranchId: nextBranch,
        isOnline,
      });
    },
    [
      switchActiveStore,
      deviceBinding,
      activePosBranchIdState,
      touchBoundDevice,
      isOnline,
    ],
  );

  const logoutAccount = useCallback(() => {
    setHeldPosBranchId(null);
    setPosLocks({});
    if (deviceBinding) {
      touchBoundDevice(deviceBinding.deviceId, null);
    }
    // POST /api/v1/auth/logout otomatis melepas POS lock di server & hapus App JWT (jangan hapus deviceToken!)
    void logoutApi().catch(() => {});
    setCurrentUser(null);
    persistCurrentUser(null);
    writeLocalJson<PersistedSessionData>(WORKSPACE_STORAGE_KEYS.SESSION, {
      userId: null,
      storeId: deviceBinding?.storeId ?? activeStoreId,
      activePosBranchId,
      isOnline,
    });
  }, [
    deviceBinding,
    touchBoundDevice,
    activeStoreId,
    activePosBranchId,
    isOnline,
  ]);

  const getBranchPosLock = useCallback(
    (branchId: BranchId): PosBranchLock | null => {
      return posLocks[branchId] ?? null;
    },
    [posLocks],
  );

  const isBranchPosLockedByOther = useCallback(
    (branchId: BranchId): boolean => {
      const lock = posLocks[branchId];
      if (!lock) return false;
      if (!deviceBinding || !currentUser) return true;
      return (
        lock.deviceId !== deviceBinding.deviceId ||
        lock.userId !== currentUser.id
      );
    },
    [posLocks, deviceBinding, currentUser],
  );

  const acquirePosLock = useCallback(
    async (
      branchId: BranchId,
    ): Promise<{ ok: boolean; error?: string; lockedBy?: PosBranchLock }> => {
      if (!currentUser || !deviceBinding) {
        return { ok: false, error: "Sesi pengguna tidak valid." };
      }

      const targetBranch = canSwitchPosBranch(currentUser.role)
        ? branchId
        : deviceBinding.branchId;

      // Saat mode Offline, izinkan masuk POS dengan cabang perangkat tanpa memanggil server
      if (!isOnline) {
        setHeldPosBranchId(targetBranch);
        return { ok: true };
      }

      try {
        const lock = await acquirePosLockApi(targetBranch);
        setHeldPosBranchId(lock.branchId);
        setPosLocks((prev) => ({ ...prev, [lock.branchId]: lock }));
        return { ok: true };
      } catch (err: unknown) {
        await refreshPosLocks();
        const message =
          err instanceof ApiClientError
            ? err.message
            : "Cabang POS sedang digunakan oleh perangkat lain.";
        return {
          ok: false,
          error: message,
          lockedBy: posLocks[targetBranch],
        };
      }
    },
    [currentUser, deviceBinding, isOnline, refreshPosLocks, posLocks],
  );

  const setOnline = useCallback((online: boolean) => {
    setIsOnlineState(online);
  }, []);

  const toggleOnline = useCallback(() => {
    setIsOnlineState((prev) => !prev);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      deviceBinding,
      isDeviceBound: deviceBinding !== null,
      currentUser,
      isAuthenticated: deviceBinding !== null && currentUser !== null,
      isOnline,
      activePosBranchId,
      bindDevice,
      unbindDevice,
      login,
      logoutAccount,
      logout: logoutAccount,
      setOnline,
      toggleOnline,
      setActivePosBranchId,
      refreshPosLocks,
      getBranchPosLock,
      isBranchPosLockedByOther,
      acquirePosLock,
      releasePosLock,
    }),
    [
      deviceBinding,
      currentUser,
      isOnline,
      activePosBranchId,
      bindDevice,
      unbindDevice,
      login,
      logoutAccount,
      setOnline,
      toggleOnline,
      setActivePosBranchId,
      refreshPosLocks,
      getBranchPosLock,
      isBranchPosLockedByOther,
      acquirePosLock,
      releasePosLock,
    ],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession harus digunakan di dalam SessionProvider");
  }
  return ctx;
}
