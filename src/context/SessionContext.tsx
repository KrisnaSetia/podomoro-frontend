import { forgetShift } from "@/src/services/offlinePin";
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
  if (!user) forgetShift();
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
    navigator.onLine &&
      sessionStorage.getItem("purnakas_manual_offline") !== "1",
  );
  const [activePosBranchIdState, setActivePosBranchIdState] =
    useState<BranchId>(
      initialSession.activePosBranchId || deviceBinding?.branchId || "",
    );

  const authErrorHandlingRef = useRef(false);
  const heldBranchRef = useRef<BranchId | null>(null);
  heldBranchRef.current = heldPosBranchId;

  const activeStoreId = currentUser?.storeId ?? deviceBinding?.storeId ?? null;
  const activePosBranchId =
    deviceBinding && currentUser && !canSwitchPosBranch(currentUser.role)
      ? deviceBinding.branchId
      : activePosBranchIdState || deviceBinding?.branchId || "";

  useEffect(() => {
    const update = () =>
      setIsOnlineState(
        navigator.onLine &&
          sessionStorage.getItem("purnakas_manual_offline") !== "1",
      );
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Manual offline mode belongs to a single cashier session.
  useEffect(() => {
    if (!currentUser) {
      sessionStorage.removeItem("purnakas_manual_offline");
      setIsOnlineState(navigator.onLine);
    }
  }, [currentUser]);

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

  // Sinkronkan deviceBinding bila berubah dari tab lain
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === WORKSPACE_STORAGE_KEYS.DEVICE_BINDING ||
        e.key === "purnakas_device_token"
      ) {
        const next = hydrateDeviceBinding();
        if (next?.deviceId !== deviceBinding?.deviceId) {
          setCurrentUser(null);
          persistCurrentUser(null);
          setAuthToken(null);
          setDeviceBinding(next);
        }
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [deviceBinding]);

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
      const first = window.setTimeout(refreshPosLocks, 0);
      const poll = window.setInterval(refreshPosLocks, 30000);
      return () => {
        clearTimeout(first);
        clearInterval(poll);
      };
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
        .catch((e: unknown) => {
          if (e instanceof ApiClientError && e.status === 409) {
            showToast("error", e.message);
            setHeldPosBranchId(null);
            setCurrentUser(null);
            persistCurrentUser(null);
            setAuthToken(null);
          }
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

  const bindDevice = useCallback((binding: LocalDeviceBinding) => {
    setDeviceBinding(binding);
    setActivePosBranchIdState(binding.branchId);
    writeLocalJson(WORKSPACE_STORAGE_KEYS.DEVICE_BINDING, binding);
  }, []);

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
    if (!targetBranch || !getAuthToken()) return;
    heldBranchRef.current = null;
    try {
      await releasePosLockApi(targetBranch);
    } catch {
      // Abaikan jika sudah terlepas di server / offline
    }
  }, []);

  const unbindDevice = useCallback(() => {
    void releasePosLock();
    setCurrentUser(null);
    persistCurrentUser(null);
    setDeviceBinding(null);
    setAuthToken(null);
    setDeviceToken(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEYS.DEVICE_BINDING);
    }
    void supabase.auth.signOut().catch(() => {});
  }, [releasePosLock, deviceBinding]);

  const login = useCallback(
    (user: UserAccount) => {
      setCurrentUser(user);
      persistCurrentUser(user);
      const nextBranch =
        deviceBinding && !canSwitchPosBranch(user.role)
          ? deviceBinding.branchId
          : (user.branchId ??
            deviceBinding?.branchId ??
            activePosBranchIdState);
      setActivePosBranchIdState(nextBranch);
      writeLocalJson<PersistedSessionData>(WORKSPACE_STORAGE_KEYS.SESSION, {
        userId: user.id,
        storeId: user.storeId,
        activePosBranchId: nextBranch,
        isOnline,
      });
    },
    [deviceBinding, activePosBranchIdState, isOnline],
  );

  const logoutAccount = useCallback(() => {
    setHeldPosBranchId(null);
    setPosLocks({});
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
  }, [deviceBinding, activeStoreId, activePosBranchId, isOnline]);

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
        heldBranchRef.current = lock.branchId;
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
        };
      }
    },
    [currentUser, deviceBinding, isOnline, refreshPosLocks],
  );

  const setOnline = useCallback((online: boolean) => {
    sessionStorage.setItem("purnakas_manual_offline", online ? "0" : "1");
    setIsOnlineState(navigator.onLine && online);
  }, []);

  const toggleOnline = useCallback(() => {
    setOnline(!isOnline);
  }, [isOnline, setOnline]);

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
