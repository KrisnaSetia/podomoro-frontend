import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useSettings } from '@/src/context/SettingsContext';
import type { BranchId, UserAccount } from '@/src/types/auth';

const SESSION_USER_ID_KEY = 'podomoro_session_user_id';
const SESSION_BRANCH_ID_KEY = 'podomoro_session_branch_id';

function isValidBranchId(value: string | null): value is BranchId {
  return value === 'C1' || value === 'C2' || value === 'C3';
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
  const { users } = useSettings();

  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    readSessionStorage(SESSION_USER_ID_KEY)
  );
  const [isOnline, setIsOnlineState] = useState<boolean>(true);
  const [activePosBranchId, setActivePosBranchIdState] = useState<BranchId>(() => {
    const saved = readSessionStorage(SESSION_BRANCH_ID_KEY);
    return isValidBranchId(saved) ? saved : 'C1';
  });

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    const found = users.find((u) => u.id === currentUserId && u.isActive);
    return found ?? null;
  }, [currentUserId, users]);

  const setActivePosBranchId = useCallback((branchId: BranchId) => {
    setActivePosBranchIdState(branchId);
    writeSessionStorage(SESSION_BRANCH_ID_KEY, branchId);
  }, []);

  const login = useCallback(
    (user: UserAccount) => {
      setCurrentUserId(user.id);
      writeSessionStorage(SESSION_USER_ID_KEY, user.id);
      if (user.branchId) {
        setActivePosBranchId(user.branchId);
      }
    },
    [setActivePosBranchId]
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
