import { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSession } from '@/src/context/SessionContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { UserRole } from '@/src/types/auth';

export function RequireGuest() {
  const { isAuthenticated } = useSession();

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

export function RequireAuth() {
  const { isAuthenticated } = useSession();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <Outlet />;
}

interface RequireRoleProps {
  allowedRoles: UserRole[];
  redirectTo?: string;
}

export function RequireRole({
  allowedRoles,
  redirectTo = '/',
}: RequireRoleProps) {
  const { currentUser } = useSession();
  const { showToast } = useUiFeedback();
  const hasNotifiedRef = useRef(false);

  const isAllowed =
    currentUser !== null && allowedRoles.includes(currentUser.role);

  useEffect(() => {
    if (!isAllowed && currentUser && !hasNotifiedRef.current) {
      hasNotifiedRef.current = true;
      showToast(
        'warning',
        'Akses ditolak. Halaman ini khusus untuk peran Admin.',
        'Akses Terbatas'
      );
    }
    if (isAllowed) {
      hasNotifiedRef.current = false;
    }
  }, [isAllowed, currentUser, showToast]);

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (!isAllowed) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}

interface RequireOnlineProps {
  redirectTo?: string;
}

export function RequireOnline({ redirectTo = '/' }: RequireOnlineProps) {
  const { isOnline } = useSession();
  const { showToast } = useUiFeedback();
  const hasNotifiedRef = useRef(false);

  useEffect(() => {
    if (!isOnline && !hasNotifiedRef.current) {
      hasNotifiedRef.current = true;
      showToast(
        'warning',
        'Koneksi sedang Offline. Modul Pengelolaan & Laporan hanya tersedia saat Online.',
        'Mode Offline Aktif'
      );
    }
    if (isOnline) {
      hasNotifiedRef.current = false;
    }
  }, [isOnline, showToast]);

  if (!isOnline) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}
