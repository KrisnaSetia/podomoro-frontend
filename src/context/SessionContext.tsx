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
import type { BranchId, UserAccount } from '@/src/types/auth';

const SESSION_USER_ID_KEY = 'podomoro_session_user_id';
const SESSION_BRANCH_ID_KEY = 'podomoro_session_branch_id';

function isValidBranchId(value: string | null): value is BranchId {
  return Boolean(value && value.trim().length > 0);
}

function readSessionStorage(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionStorage(key: string, value: string | null) {
  try {
    if (value === null) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, value);
    }
  } catch {
    // Abaikan jika storage tidak tersedia (mis. mode private ketat)
  }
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
    switchActiveStore,
  } = useSettings();

  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    readSessionStorage(SESSION_USER_ID_KEY)
  );
  const [isOnline, setIsOnlineState] = useState<boolean>(true);
  const [activePosBranchIdState, setActivePosBranchIdState] = useState<BranchId>(
    () => {
      const saved = readSessionStorage(SESSION_BRANCH_ID_KEY);
      return isValidBranchId(saved) ? saved : 'C1';
    }
  );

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

  const setActivePosBranchId = useCallback((branchId: BranchId) => {
    setActivePosBranchIdState(branchId);
    writeSessionStorage(SESSION_BRANCH_ID_KEY, branchId);
  }, []);

  const login = useCallback(
    (user: UserAccount) => {
      switchActiveStore(user.storeId);
      setCurrentUserId(user.id);
      writeSessionStorage(SESSION_USER_ID_KEY, user.id);
      if (user.branchId) {
        setActivePosBranchId(user.branchId);
      }
    },
    [switchActiveStore, setActivePosBranchId]
  );

  const logout = useCallback(() => {
    setCurrentUserId(null);
    writeSessionStorage(SESSION_USER_ID_KEY, null);
  }, []);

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
