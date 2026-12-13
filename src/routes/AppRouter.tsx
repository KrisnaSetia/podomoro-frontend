import { useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { BranchSelectorModal } from '@/src/components/modal/home/BranchSelectorModal';
import { TopBar } from '@/src/components/top-bar/TopBar';
import { useSession } from '@/src/context/SessionContext';
import { ForgotPasswordPage } from '@/src/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/src/pages/auth/LoginPage';
import { RegisterStorePage } from '@/src/pages/auth/RegisterStorePage';
import { ModuleSelectPage } from '@/src/pages/home/ModuleSelectPage';
import { PosPage } from '@/src/pages/pos/PosPage';
import { CustomersPage } from '@/src/pages/store-management/CustomersPage';
import { DashboardPage } from '@/src/pages/store-management/DashboardPage';
import { MasterProductsPage } from '@/src/pages/store-management/MasterProductsPage';
import { SettingsUsersPage } from '@/src/pages/store-management/SettingsUsersPage';
import { StockManagementPage } from '@/src/pages/store-management/StockManagementPage';
import { StoreInfoPage } from '@/src/pages/store-management/StoreInfoPage';
import { StoreManagementPage } from '@/src/pages/store-management/StoreManagementPage';
import { StoreTransactionsPage } from '@/src/pages/store-management/StoreTransactionsPage';
import { SuppliersPage } from '@/src/pages/store-management/SuppliersPage';
import { TransferStockPage } from '@/src/pages/store-management/TransferStockPage';
import {
  RequireAuth,
  RequireGuest,
  RequireOnline,
  RequireRole,
} from '@/src/routes/RouteGuards';
import type { ActiveModule, BranchId, UserAccount } from '@/src/types/auth';

function LoginRoute() {
  const { login } = useSession();
  const navigate = useNavigate();

  const handleLoginSuccess = (user: UserAccount) => {
    login(user);
    navigate('/', { replace: true });
  };

  return <LoginPage onLoginSuccess={handleLoginSuccess} />;
}

function HomeRoute() {
  const {
    currentUser,
    isOnline,
    activePosBranchId,
    toggleOnline,
    logout,
    setActivePosBranchId,
  } = useSession();
  const navigate = useNavigate();
  const [showBranchSelector, setShowBranchSelector] = useState(false);

  if (!currentUser) return null;

  const handleSelectModule = (module: Exclude<ActiveModule, 'menu'>) => {
    if (module === 'pos') {
      setShowBranchSelector(true);
      return;
    }

    if (module === 'management' && isOnline && currentUser.role === 'admin') {
      navigate('/admin/dashboard');
    }
  };

  const handlePickPosBranch = (branchId: BranchId) => {
    setActivePosBranchId(branchId);
    setShowBranchSelector(false);
    navigate('/pos');
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen w-full bg-[#F6F5F0] flex flex-col">
      <TopBar
        user={currentUser}
        isOnline={isOnline}
        onToggleOnline={toggleOnline}
        onLogout={handleLogout}
      />

      <ModuleSelectPage
        user={currentUser}
        isOnline={isOnline}
        onSelectModule={handleSelectModule}
      />

      {showBranchSelector && (
        <BranchSelectorModal
          defaultBranchId={currentUser.branchId}
          currentBranchId={activePosBranchId}
          onSelectBranch={handlePickPosBranch}
          onClose={() => setShowBranchSelector(false)}
        />
      )}
    </div>
  );
}

function PosRoute() {
  const {
    currentUser,
    activePosBranchId,
    isOnline,
    setActivePosBranchId,
    toggleOnline,
    logout,
  } = useSession();
  const navigate = useNavigate();
  const location = useLocation();

  if (!currentUser) return null;

  const activeView: 'cashier' | 'history' =
    location.pathname === '/pos/history' ? 'history' : 'cashier';

  const handleChangeView = (nextView: 'cashier' | 'history') => {
    navigate(nextView === 'history' ? '/pos/history' : '/pos');
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <PosPage
      user={currentUser}
      activeBranchId={activePosBranchId}
      isOnline={isOnline}
      activeView={activeView}
      onChangeView={handleChangeView}
      onChangeBranch={setActivePosBranchId}
      onBackToMenu={() => navigate('/')}
      onToggleOnline={toggleOnline}
      onLogout={handleLogout}
    />
  );
}

function AdminLayoutRoute() {
  const { currentUser, isOnline, toggleOnline, logout } = useSession();
  const navigate = useNavigate();

  if (!currentUser) return null;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <StoreManagementPage
      user={currentUser}
      isOnline={isOnline}
      onToggleOnline={toggleOnline}
      onBackToMenu={() => navigate('/')}
      onLogout={handleLogout}
    />
  );
}

function AdminStockRoute() {
  const { currentUser } = useSession();
  if (!currentUser) return null;
  return <StockManagementPage user={currentUser} />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<RequireGuest />}>
          <Route path="/login" element={<LoginRoute />} />
          <Route path="/register" element={<RegisterStorePage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/pos/*" element={<PosRoute />} />

          <Route element={<RequireRole allowedRoles={['admin']} />}>
            <Route element={<RequireOnline />}>
              <Route path="/admin" element={<AdminLayoutRoute />}>
                <Route
                  index
                  element={<Navigate to="/admin/dashboard" replace />}
                />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="transactions" element={<StoreTransactionsPage />} />
                <Route path="products" element={<MasterProductsPage />} />
                <Route path="stock" element={<AdminStockRoute />} />
                <Route path="transfers" element={<TransferStockPage />} />
                <Route path="suppliers" element={<SuppliersPage />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route
                  path="store-info"
                  element={<Navigate to="/admin/settings/store" replace />}
                />
                <Route
                  path="settings"
                  element={<Navigate to="/admin/settings/store" replace />}
                />
                <Route path="settings/store" element={<StoreInfoPage />} />
                <Route path="settings/users" element={<SettingsUsersPage />} />
                <Route
                  path="*"
                  element={<Navigate to="/admin/dashboard" replace />}
                />
              </Route>
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
