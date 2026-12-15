import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useSettings } from '@/src/context/SettingsContext';
import { PLATFORM_INFO } from '@/src/data/accounts';
import type { BranchId, UserAccount } from '@/src/types/auth';
import {
  readLocalJson,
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

interface SessionContextValue {
  currentUser: UserAccount | null;
  isAuthenticated: boolean;
  isOnline: boolean;
  activePosBranchId: BranchId;
  login: (user: UserAccount) => void;
  logout: () => void;
  setOnline: (online: boolean) => void;
  toggleOnline: () => void;
  setActivePosBranchId: (branchId: BranchId) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const {
    allUsers,
    activeBranches,
    activeStoreId,
    storeProfile,
    switchActiveStore,
  } = useSettings();

  const [initialSession] = useState<PersistedSessionData>(() =>
    hydrateInitialSession()
  );

  const [currentUserId, setCurrentUserId] = useState<string | null>(
    initialSession.userId
  );
  const [isOnline, setIsOnlineState] = useState<boolean>(
    initialSession.isOnline
  );
  const [activePosBranchIdState, setActivePosBranchIdState] =
    useState<BranchId>(initialSession.activePosBranchId);

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    const found = allUsers.find((u) => u.id === currentUserId && u.isActive);
    return found ?? null;
  }, [currentUserId, allUsers]);

  // Pastikan workspace aktif selalu sinkron dengan storeId milik user yang sedang login
  useEffect(() => {
    if (currentUser && currentUser.storeId !== activeStoreId) {
      switchActiveStore(currentUser.storeId);
    }
  }, [currentUser, activeStoreId, switchActiveStore]);

  const activePosBranchId = useMemo<BranchId>(() => {
    if (activeBranches.some((b) => b.id === activePosBranchIdState)) {
      return activePosBranchIdState;
    }
    return activeBranches[0]?.id ?? activePosBranchIdState;
  }, [activeBranches, activePosBranchIdState]);

  // Simpan sesi secara persisten ke localStorage agar refresh / buka ulang aplikasi langsung auto-login
  useEffect(() => {
    writeLocalJson<PersistedSessionData>(WORKSPACE_STORAGE_KEYS.SESSION, {
      userId: currentUser ? currentUser.id : null,
      storeId: currentUser ? currentUser.storeId : activeStoreId,
      activePosBranchId,
      isOnline,
    });
  }, [currentUser, activeStoreId, activePosBranchId, isOnline]);

  // Sinkronkan judul tab browser dengan nama toko aktif & branding PurnaKas
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (currentUser && storeProfile.storeName) {
      document.title = `${storeProfile.storeName} · ${PLATFORM_INFO.name}`;
    } else {
      document.title = `${PLATFORM_INFO.name} — ${PLATFORM_INFO.tagline}`;
    }
  }, [currentUser, storeProfile.storeName]);

  const setActivePosBranchId = useCallback((branchId: BranchId) => {
    setActivePosBranchIdState(branchId);
  }, []);

  const login = useCallback(
    (user: UserAccount) => {
      switchActiveStore(user.storeId);
      setCurrentUserId(user.id);
      const nextBranch = user.branchId ?? activePosBranchIdState;
      if (user.branchId) {
        setActivePosBranchIdState(user.branchId);
      }
      writeLocalJson<PersistedSessionData>(WORKSPACE_STORAGE_KEYS.SESSION, {
        userId: user.id,
        storeId: user.storeId,
        activePosBranchId: nextBranch,
        isOnline,
      });
    },
    [switchActiveStore, activePosBranchIdState, isOnline]
  );

  const logout = useCallback(() => {
    setCurrentUserId(null);
    writeLocalJson<PersistedSessionData>(WORKSPACE_STORAGE_KEYS.SESSION, {
      userId: null,
      storeId: activeStoreId,
      activePosBranchId,
      isOnline,
    });
  }, [activeStoreId, activePosBranchId, isOnline]);

  const setOnline = useCallback((online: boolean) => {
    setIsOnlineState(online);
  }, []);

  const toggleOnline = useCallback(() => {
    setIsOnlineState((prev) => !prev);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      currentUser,
      isAuthenticated: currentUser !== null,
      isOnline,
      activePosBranchId,
      login,
      logout,
      setOnline,
      toggleOnline,
      setActivePosBranchId,
    }),
    [
      currentUser,
      isOnline,
      activePosBranchId,
      login,
      logout,
      setOnline,
      toggleOnline,
      setActivePosBranchId,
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
