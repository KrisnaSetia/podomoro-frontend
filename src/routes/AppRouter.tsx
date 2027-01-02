import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { BranchSelectorModal } from "@/src/components/modal/home/BranchSelectorModal";
import { FullScreenLoader } from "@/src/components/LoadingState";
import { TopBar } from "@/src/components/top-bar/TopBar";
import { useSession } from "@/src/context/SessionContext";
import { useSettings } from "@/src/context/SettingsContext";
import { useUiFeedback } from "@/src/context/UiFeedbackContext";
import { canAccessManagement, canSwitchPosBranch } from "@/src/domain/rbac";
import { AccountLoginPage } from "@/src/pages/auth/AccountLoginPage";
import { ForgotPasswordPage } from "@/src/pages/auth/ForgotPasswordPage";
import { LoginPage } from "@/src/pages/auth/LoginPage";
import { RegisterStorePage } from "@/src/pages/auth/RegisterStorePage";
import { SsoCallbackPage } from "@/src/pages/auth/SsoCallbackPage";
import { WelcomePage } from "@/src/pages/auth/WelcomePage";
import { ModuleSelectPage } from "@/src/pages/home/ModuleSelectPage";
import { PosPage } from "@/src/pages/pos/PosPage";
import { CustomersPage } from "@/src/pages/store-management/CustomersPage";
import { DashboardPage } from "@/src/pages/store-management/DashboardPage";
import { MasterProductsPage } from "@/src/pages/store-management/MasterProductsPage";
import { SettingsCashierPage } from "@/src/pages/store-management/SettingsCashierPage";
import { SettingsDevicesPage } from "@/src/pages/store-management/SettingsDevicesPage";
import { SettingsUsersPage } from "@/src/pages/store-management/SettingsUsersPage";
import { StockManagementPage } from "@/src/pages/store-management/StockManagementPage";
import { StoreInfoPage } from "@/src/pages/store-management/StoreInfoPage";
import { StoreManagementPage } from "@/src/pages/store-management/StoreManagementPage";
import { StoreTransactionsPage } from "@/src/pages/store-management/StoreTransactionsPage";
import { SuppliersPage } from "@/src/pages/store-management/SuppliersPage";
import { TransferStockPage } from "@/src/pages/store-management/TransferStockPage";
import {
  RequireAuth,
  RequireBoundGuest,
  RequireOnline,
  RequireRole,
  RequireUnboundOrAuthFlow,
} from "@/src/routes/RouteGuards";
import type { ActiveModule, BranchId } from "@/src/types/auth";

function HomeRoute() {
  const {
    currentUser,
    deviceBinding,
    isOnline,
    activePosBranchId,
    toggleOnline,
    logoutAccount,
    setActivePosBranchId,
    getBranchPosLock,
    isBranchPosLockedByOther,
  } = useSession();
  const { getBranchInfo } = useSettings();
  const { showToast } = useUiFeedback();
  const navigate = useNavigate();
  const [showBranchSelector, setShowBranchSelector] = useState(false);

  if (!currentUser || !deviceBinding) return null;

  const handleSelectModule = (module: Exclude<ActiveModule, "menu">) => {
    if (module === "pos") {
      if (canSwitchPosBranch(currentUser.role)) {
        setShowBranchSelector(true);
        return;
      }

      const targetBranchId = deviceBinding.branchId;
      const existingLock = getBranchPosLock(targetBranchId);
      if (existingLock && isBranchPosLockedByOther(targetBranchId)) {
        const branchName = getBranchInfo(targetBranchId).name;
        showToast(
          "warning",
          `POS ${branchName} sedang digunakan oleh ${existingLock.userName}.`,
          "Cabang Sedang Aktif",
        );
        return;
      }
      setActivePosBranchId(targetBranchId);
      navigate("/pos");
      return;
    }

    if (
      module === "management" &&
      isOnline &&
      canAccessManagement(currentUser.role)
    ) {
      navigate("/admin/dashboard");
    }
  };

  const handlePickPosBranch = (branchId: BranchId) => {
    if (isBranchPosLockedByOther(branchId)) {
      const lock = getBranchPosLock(branchId);
      showToast(
        "warning",
        `Cabang ini sedang digunakan di POS oleh ${lock?.userName ?? "pengguna lain"}.`,
        "Cabang Sedang Aktif",
      );
      return;
    }
    setActivePosBranchId(branchId);
    setShowBranchSelector(false);
    navigate("/pos");
  };

  const handleLogout = () => {
    logoutAccount();
    navigate("/account-login", { replace: true });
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
          defaultBranchId={deviceBinding.branchId}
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
    deviceBinding,
    activePosBranchId,
    isOnline,
    setActivePosBranchId,
    toggleOnline,
    logoutAccount,
    acquirePosLock,
    releasePosLock,
    getBranchPosLock,
    isBranchPosLockedByOther,
  } = useSession();
  const { showToast } = useUiFeedback();
  const navigate = useNavigate();
  const location = useLocation();
  const [lockedBranch, setLockedBranch] = useState<string>();

  const effectiveBranchId =
    currentUser && !canSwitchPosBranch(currentUser.role) && deviceBinding
      ? deviceBinding.branchId
      : activePosBranchId;

  useEffect(() => {
    if (!currentUser || !deviceBinding) return;
    let active = true;


    void acquirePosLock(effectiveBranchId).then((res) => {
      if (!active) return;
      if (!res.ok) {
        const branchName = "cabang ini";
        showToast(
          "warning",
          res.error ??
            `POS ${branchName} sedang aktif digunakan oleh ${res.lockedBy?.userName ?? "pengguna lain"}.`,
          "Akses POS Ditolak",
        );
        navigate("/", { replace: true });
        return;
      }
      setLockedBranch(effectiveBranchId);
    });

    return () => {
      active = false;
    };
  }, [
    currentUser,
    deviceBinding,
    effectiveBranchId,
    acquirePosLock,
    showToast,
    navigate,
  ]);

  useEffect(() => {
    return () => {
      void releasePosLock();
    };
  }, [releasePosLock]);

  if (!currentUser || !deviceBinding) return null;

  if (lockedBranch !== effectiveBranchId) {
    return (
      <FullScreenLoader
        title="Menyiapkan Halaman..."
        subtitle="Validasi akun untuk akses POS. Mohon tunggu sebentar"
      />
    );
  }

  const activeView: "cashier" | "history" =
    location.pathname === "/pos/history" ? "history" : "cashier";

  const handleChangeView = (nextView: "cashier" | "history") => {
    navigate(nextView === "history" ? "/pos/history" : "/pos");
  };

  const handleChangeBranch = (nextBranchId: BranchId) => {
    if (!canSwitchPosBranch(currentUser.role)) return;
    if (isBranchPosLockedByOther(nextBranchId)) {
      const lock = getBranchPosLock(nextBranchId);
      showToast(
        "warning",
        `Cabang tujuan sedang digunakan di POS oleh ${lock?.userName ?? "pengguna lain"}.`,
        "Cabang Sedang Aktif",
      );
      return;
    }
    setActivePosBranchId(nextBranchId);
  };

  const handleBackToMenu = () => {
    releasePosLock();
    navigate("/");
  };

  const handleLogout = () => {
    releasePosLock();
    logoutAccount();
    navigate("/account-login", { replace: true });
  };

  return (
    <PosPage
      user={currentUser}
      activeBranchId={effectiveBranchId}
      isOnline={isOnline}
      activeView={activeView}
      onChangeView={handleChangeView}
      onChangeBranch={handleChangeBranch}
      onBackToMenu={handleBackToMenu}
      onToggleOnline={toggleOnline}
      onLogout={handleLogout}
    />
  );
}

function AdminLayoutRoute() {
  const { currentUser, isOnline, toggleOnline, logoutAccount } = useSession();
  const navigate = useNavigate();

  if (!currentUser) return null;

  const handleLogout = () => {
    logoutAccount();
    navigate("/account-login", { replace: true });
  };

  return (
    <StoreManagementPage
      user={currentUser}
      isOnline={isOnline}
      onToggleOnline={toggleOnline}
      onBackToMenu={() => navigate("/")}
      onLogout={handleLogout}
    />
  );
}

function AdminStockRoute() {
  const { currentUser } = useSession();
  if (!currentUser) return null;
  return <StockManagementPage user={currentUser} />;
}

function AdminSettingsIndexRedirect() {
  const { currentUser } = useSession();
  const target =
    currentUser?.role === "owner"
      ? "/admin/settings/store"
      : "/admin/settings/cashier";
  return <Navigate to={target} replace />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/sso-callback" element={<SsoCallbackPage />} />

        <Route element={<RequireUnboundOrAuthFlow />}>
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterStorePage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        <Route element={<RequireBoundGuest />}>
          <Route path="/account-login" element={<AccountLoginPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/pos/*" element={<PosRoute />} />

          <Route element={<RequireRole allowedRoles={["owner", "admin"]} />}>
            <Route element={<RequireOnline />}>
              <Route path="/admin" element={<AdminLayoutRoute />}>
                <Route
                  index
                  element={<Navigate to="/admin/dashboard" replace />}
                />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route
                  path="transactions"
                  element={<StoreTransactionsPage />}
                />
                <Route path="products" element={<MasterProductsPage />} />
                <Route path="stock" element={<AdminStockRoute />} />
                <Route path="transfers" element={<TransferStockPage />} />
                <Route path="suppliers" element={<SuppliersPage />} />
                <Route path="customers" element={<CustomersPage />} />

                <Route
                  path="settings"
                  element={<AdminSettingsIndexRedirect />}
                />
                <Route
                  path="settings/cashier"
                  element={<SettingsCashierPage />}
                />

                <Route
                  element={
                    <RequireRole
                      allowedRoles={["owner"]}
                      redirectTo="/admin/dashboard"
                    />
                  }
                >
                  <Route
                    path="store-info"
                    element={<Navigate to="/admin/settings/store" replace />}
                  />
                  <Route path="settings/store" element={<StoreInfoPage />} />
                  <Route
                    path="settings/users"
                    element={<SettingsUsersPage />}
                  />
                  <Route
                    path="settings/devices"
                    element={<SettingsDevicesPage />}
                  />
                </Route>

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
