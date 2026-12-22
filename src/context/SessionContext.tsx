import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '@/src/services/supabaseClient';
import { useSettings } from '@/src/context/SettingsContext';
import { PLATFORM_INFO } from '@/src/data/accounts';
import {
  canAccountLoginOnBranchDevice,
  canSwitchPosBranch,
  isPosLockBlocking,
  POS_LOCK_STALE_MS,
} from '@/src/domain/rbac';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type {
  BranchId,
  LocalDeviceBinding,
  PosBranchLock,
  UserAccount,
} from '@/src/types/auth';
import {
  broadcastWorkspaceSync,
  getOrCreateTabId,
  readLocalJson,
  SYNC_CHANNEL_NAME,
  WORKSPACE_STORAGE_KEYS,
  writeLocalJson,
  type PersistedSessionData,
} from '@/src/utils/workspaceStorage';

function isValidBranchId(value: string | null | undefined): value is BranchId {
  return Boolean(value && value.trim().length > 0);
}

function hydrateInitialSession(): PersistedSessionData {
  const saved = readLocalJson<PersistedSessionData>(
    WORKSPACE_STORAGE_KEYS.SESSION
  );
  if (saved && typeof saved === 'object') {
    return {
      userId: typeof saved.userId === 'string' ? saved.userId : null,
      storeId: typeof saved.storeId === 'string' ? saved.storeId : null,
      activePosBranchId: isValidBranchId(saved.activePosBranchId)
        ? saved.activePosBranchId
        : 'C1',
      isOnline: typeof saved.isOnline === 'boolean' ? saved.isOnline : true,
    };
  }
  return {
    userId: null,
    storeId: null,
    activePosBranchId: 'C1',
    isOnline: true,
  };
}

function hydrateDeviceBinding(): LocalDeviceBinding | null {
  const saved = readLocalJson<LocalDeviceBinding>(
    WORKSPACE_STORAGE_KEYS.DEVICE_BINDING
  );
  if (
    saved &&
    typeof saved === 'object' &&
    typeof saved.deviceId === 'string' &&
    typeof saved.storeId === 'string' &&
    typeof saved.branchId === 'string'
  ) {
    return {
      ...saved,
      deviceType:
        saved.deviceType === 'owner_personal' ? 'owner_personal' : 'branch_pos',
    };
  }
  return null;
}

function hydratePosLocks(): Record<string, PosBranchLock> {
  const saved = readLocalJson<Record<string, PosBranchLock>>(
    WORKSPACE_STORAGE_KEYS.POS_LOCKS
  );
  return saved && typeof saved === 'object' ? saved : {};
}

function makePosLockKey(storeId: string, branchId: BranchId): string {
  return `${storeId}:${branchId}`;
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
  getBranchPosLock: (branchId: BranchId) => PosBranchLock | null;
  isBranchPosLockedByOther: (branchId: BranchId) => boolean;
  acquirePosLock: (
    branchId: BranchId
  ) => { ok: boolean; lockedBy?: PosBranchLock };
  releasePosLock: (branchId?: BranchId) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const { showToast } = useUiFeedback();
  const {
    allUsers,
    activeBranches,
    activeStoreId,
    storeProfile,
    switchActiveStore,
    touchBoundDevice,
    isDeviceRevoked,
  } = useSettings();

  const [tabId] = useState<string>(() => getOrCreateTabId());
  const [initialSession] = useState<PersistedSessionData>(() =>
    hydrateInitialSession()
  );
  const [deviceBinding, setDeviceBinding] = useState<LocalDeviceBinding | null>(
    () => hydrateDeviceBinding()
  );
  const [posLocks, setPosLocks] = useState<Record<string, PosBranchLock>>(() =>
    hydratePosLocks()
  );

  const [currentUserId, setCurrentUserId] = useState<string | null>(
    initialSession.userId
  );
  const [isOnline, setIsOnlineState] = useState<boolean>(
    initialSession.isOnline
  );
  const [activePosBranchIdState, setActivePosBranchIdState] =
    useState<BranchId>(
      deviceBinding?.branchId ?? initialSession.activePosBranchId
    );

  const revokingRef = useRef(false);

  const currentUser = useMemo(() => {
    if (!currentUserId || !deviceBinding) return null;
    const found = allUsers.find(
      (u) =>
        u.id === currentUserId &&
        canAccountLoginOnBranchDevice(
          u,
          deviceBinding.storeId,
          deviceBinding.branchId,
          deviceBinding.deviceType
        )
    );
    return found ?? null;
  }, [currentUserId, deviceBinding, allUsers]);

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

  // Persistensi sesi lokal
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
    } else if (typeof window !== 'undefined') {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEYS.DEVICE_BINDING);
    }
  }, [deviceBinding]);

  // Sinkronkan judul tab browser
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (deviceBinding && storeProfile.storeName) {
      document.title = `${storeProfile.storeName} · ${PLATFORM_INFO.name}`;
    } else {
      document.title = `${PLATFORM_INFO.name} — ${PLATFORM_INFO.tagline}`;
    }
  }, [deviceBinding, storeProfile.storeName]);

  // Sinkronkan POS locks lintas tab secara real-time
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reloadLocks = () => setPosLocks(hydratePosLocks());

    const handleStorage = (e: StorageEvent) => {
      if (e.key === WORKSPACE_STORAGE_KEYS.POS_LOCKS) {
        reloadLocks();
      }
      if (e.key === WORKSPACE_STORAGE_KEYS.DEVICE_BINDING) {
        setDeviceBinding(hydrateDeviceBinding());
      }
    };

    window.addEventListener('storage', handleStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<{ topic?: string }>) => {
        if (event.data?.topic === 'pos_locks') reloadLocks();
      };
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      channel?.close();
    };
  }, []);

  const releaseAllTabLocks = useCallback(
    (targetBranchId?: BranchId) => {
      const latest = hydratePosLocks();
      let changed = false;
      const next: Record<string, PosBranchLock> = {};
      for (const [k, lock] of Object.entries(latest)) {
        const matchesTab = lock.tabId === tabId;
        const matchesBranch =
          !targetBranchId || lock.branchId === targetBranchId;
        if (matchesTab && matchesBranch) {
          changed = true;
        } else {
          next[k] = lock;
        }
      }
      if (changed) {
        writeLocalJson(WORKSPACE_STORAGE_KEYS.POS_LOCKS, next);
        setPosLocks(next);
        broadcastWorkspaceSync('pos_locks');
      }
    },
    [tabId]
  );

  // Auto-release POS lock saat tab ditutup atau direload
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleUnload = () => {
      releaseAllTabLocks();
    };
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, [releaseAllTabLocks]);

  // Heartbeat 10 detik selama tab ini memegang lock POS aktif
  useEffect(() => {
    const holdsAnyLock = Object.values(posLocks).some(
      (l) => l.tabId === tabId
    );
    if (!holdsAnyLock) return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      const latest = hydratePosLocks();
      let changed = false;
      const next: Record<string, PosBranchLock> = {};
      for (const [k, lock] of Object.entries(latest)) {
        if (lock.tabId === tabId) {
          next[k] = { ...lock, lastHeartbeatAt: now };
          changed = true;
        } else {
          next[k] = lock;
        }
      }
      if (changed) {
        writeLocalJson(WORKSPACE_STORAGE_KEYS.POS_LOCKS, next);
        setPosLocks(next);
        broadcastWorkspaceSync('pos_locks');
      }
      if (deviceBinding) {
        touchBoundDevice(deviceBinding.deviceId, currentUser);
      }
    }, 10_000);

    return () => window.clearInterval(timer);
  }, [posLocks, tabId, deviceBinding, currentUser, touchBoundDevice]);

  // Deteksi Remote Revoke oleh Owner secara real-time
  useEffect(() => {
    if (!deviceBinding || revokingRef.current) return;
    if (isDeviceRevoked(deviceBinding.deviceId)) {
      revokingRef.current = true;
      releaseAllTabLocks();
      setCurrentUserId(null);
      setDeviceBinding(null);
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(WORKSPACE_STORAGE_KEYS.DEVICE_BINDING);
      }
      void supabase.auth.signOut().catch(() => {});
      showToast(
        'warning',
        'Koneksi perangkat ini telah diputus oleh Owner. Silakan aktifkan ulang untuk melanjutkan.',
        'Perangkat Diputus'
      );
      window.setTimeout(() => {
        revokingRef.current = false;
      }, 500);
    }
  }, [deviceBinding, isDeviceRevoked, releaseAllTabLocks, showToast]);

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
    [switchActiveStore]
  );

  const unbindDevice = useCallback(() => {
    releaseAllTabLocks();
    if (deviceBinding) {
      touchBoundDevice(deviceBinding.deviceId, null);
    }
    setCurrentUserId(null);
    setDeviceBinding(null);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEYS.DEVICE_BINDING);
    }
    void supabase.auth.signOut().catch(() => {});
  }, [releaseAllTabLocks, deviceBinding, touchBoundDevice]);

  const login = useCallback(
    (user: UserAccount) => {
      switchActiveStore(user.storeId);
      setCurrentUserId(user.id);
      const nextBranch =
        deviceBinding && !canSwitchPosBranch(user.role)
          ? deviceBinding.branchId
          : user.branchId ?? deviceBinding?.branchId ?? activePosBranchIdState;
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
    ]
  );

  const logoutAccount = useCallback(() => {
    releaseAllTabLocks();
    if (deviceBinding) {
      touchBoundDevice(deviceBinding.deviceId, null);
    }
    setCurrentUserId(null);
    writeLocalJson<PersistedSessionData>(WORKSPACE_STORAGE_KEYS.SESSION, {
      userId: null,
      storeId: deviceBinding?.storeId ?? activeStoreId,
      activePosBranchId,
      isOnline,
    });
  }, [
    releaseAllTabLocks,
    deviceBinding,
    touchBoundDevice,
    activeStoreId,
    activePosBranchId,
    isOnline,
  ]);

  const getBranchPosLock = useCallback(
    (branchId: BranchId): PosBranchLock | null => {
      const storeId = deviceBinding?.storeId ?? activeStoreId;
      const key = makePosLockKey(storeId, branchId);
      const lock = posLocks[key];
      if (!lock) return null;
      if (Date.now() - lock.lastHeartbeatAt > POS_LOCK_STALE_MS) return null;
      return lock;
    },
    [deviceBinding?.storeId, activeStoreId, posLocks]
  );

  const isBranchPosLockedByOther = useCallback(
    (branchId: BranchId): boolean => {
      const storeId = deviceBinding?.storeId ?? activeStoreId;
      const key = makePosLockKey(storeId, branchId);
      return isPosLockBlocking(posLocks[key], tabId, Date.now());
    },
    [deviceBinding?.storeId, activeStoreId, posLocks, tabId]
  );

  const acquirePosLock = useCallback(
    (branchId: BranchId): { ok: boolean; lockedBy?: PosBranchLock } => {
      if (!currentUser || !deviceBinding) {
        return { ok: false };
      }
      const storeId = deviceBinding.storeId;
      const key = makePosLockKey(storeId, branchId);
      const latest = hydratePosLocks();
      const existing = latest[key];
      const now = Date.now();

      if (isPosLockBlocking(existing, tabId, now)) {
        setPosLocks(latest);
        return { ok: false, lockedBy: existing };
      }

      // Lepas lock cabang lain yang mungkin masih dipegang tab ini
      const cleaned: Record<string, PosBranchLock> = {};
      for (const [k, l] of Object.entries(latest)) {
        if (l.tabId !== tabId || k === key) {
          cleaned[k] = l;
        }
      }

      const nextLock: PosBranchLock = {
        storeId,
        branchId,
        userId: currentUser.id,
        userName: currentUser.fullName,
        userRole: currentUser.role,
        deviceId: deviceBinding.deviceId,
        deviceName: deviceBinding.deviceName,
        tabId,
        startedAt:
          existing && existing.tabId === tabId ? existing.startedAt : now,
        lastHeartbeatAt: now,
      };
      cleaned[key] = nextLock;
      writeLocalJson(WORKSPACE_STORAGE_KEYS.POS_LOCKS, cleaned);
      setPosLocks(cleaned);
      broadcastWorkspaceSync('pos_locks');
      touchBoundDevice(deviceBinding.deviceId, currentUser);
      return { ok: true };
    },
    [currentUser, deviceBinding, tabId, touchBoundDevice]
  );

  const releasePosLock = useCallback(
    (branchId?: BranchId) => {
      releaseAllTabLocks(branchId);
    },
    [releaseAllTabLocks]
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
      getBranchPosLock,
      isBranchPosLockedByOther,
      acquirePosLock,
      releasePosLock,
    ]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession harus digunakan di dalam SessionProvider');
  }
  return ctx;
}
