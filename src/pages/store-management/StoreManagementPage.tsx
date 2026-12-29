import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Building2,
  ClipboardList,
  MonitorSmartphone,
  Package,
  Settings,
  SlidersHorizontal,
  Store,
  UserCog,
  Users,
} from "lucide-react";
import { Outlet } from "react-router-dom";
import {
  StoreManagementSidebar,
  type StoreManagementNavItem,
} from "@/src/components/store-management/layout/StoreManagementSidebar";
import { StoreManagementTopBar } from "@/src/components/top-bar/StoreManagementTopBar";
import { useCatalog } from "@/src/context/CatalogContext";
import { useSettings } from "@/src/context/SettingsContext";
import { useUiFeedback } from "@/src/context/UiFeedbackContext";
import { canAccessSettings } from "@/src/domain/rbac";
import type { UserAccount } from "@/src/types/auth";
import {
  getUniqueVariantNames,
  getVariantStockAtBranch,
} from "@/src/utils/posHelpers";

interface StoreManagementPageProps {
  user: UserAccount;
  isOnline: boolean;
  onToggleOnline: () => void;
  onBackToMenu: () => void;
  onLogout: () => void;
}

export function StoreManagementPage({
  user,
  isOnline,
  onToggleOnline,
  onBackToMenu,
  onLogout,
}: StoreManagementPageProps) {
  const { products } = useCatalog();
  const { activeBranches } = useSettings();
  const { openConfirmDialog } = useUiFeedback();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const handleLogoutClick = () => {
    openConfirmDialog({
      title: "Konfirmasi Keluar Akun",
      message: `Anda akan keluar dari akun ${user.fullName} dan kembali ke layar Login.`,
      confirmLabel: "Ya, Keluar",
      cancelLabel: "Batal",
      tone: "danger",
      onConfirm: onLogout,
    });
  };

  const lowStockCount = useMemo(() => {
    let count = 0;
    for (const prod of products) {
      const variantNames = getUniqueVariantNames(prod);
      if (variantNames.length > 0) {
        for (const vName of variantNames) {
          for (const b of activeBranches) {
            if (
              getVariantStockAtBranch(prod, vName, b.id) <= prod.minStockBase
            ) {
              count += 1;
            }
          }
        }
      } else {
        for (const b of activeBranches) {
          if ((prod.stockByBranch[b.id] ?? 0) <= prod.minStockBase) {
            count += 1;
          }
        }
      }
    }
    return count;
  }, [products, activeBranches]);

  const showOwnerSettings = canAccessSettings(user.role);
  const settingsChildren = [
    ...(showOwnerSettings
      ? [
          {
            id: "settings-store",
            to: "/admin/settings/store",
            label: "Toko & Pemilik",
            icon: Store,
          },
          {
            id: "settings-users",
            to: "/admin/settings/users",
            label: "Pengguna & Akun",
            icon: UserCog,
          },
          {
            id: "settings-cashier",
            to: "/admin/settings/cashier",
            label: "Pengaturan Kasir",
            icon: SlidersHorizontal,
          },
          {
            id: "settings-devices",
            to: "/admin/settings/devices",
            label: "Manajemen Perangkat",
            icon: MonitorSmartphone,
          },
        ]
      : []),
  ];

  const navItems: StoreManagementNavItem[] = [
    {
      id: "dashboard",
      to: "/admin/dashboard",
      label: "Dashboard Penjualan",
      icon: BarChart3,
    },
    {
      id: "transactions",
      to: "/admin/transactions",
      label: "Riwayat Transaksi",
      icon: ClipboardList,
    },
    {
      id: "products",
      to: "/admin/products",
      label: "Manajemen Barang & Harga",
      icon: Package,
    },
    {
      id: "stock",
      to: "/admin/stock",
      label: "Stok & Penerimaan",
      icon: Boxes,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: "transfers",
      to: "/admin/transfers",
      label: "Transfer Antar-Cabang",
      icon: ArrowLeftRight,
    },
    {
      id: "suppliers",
      to: "/admin/suppliers",
      label: "Supplier & Tim Sales",
      icon: Building2,
    },
    {
      id: "customers",
      to: "/admin/customers",
      label: "Pelanggan & Top Spender",
      icon: Users,
    },
    {
      id: "settings",
      to: "/admin/settings",
      label: "Pengaturan",
      icon: Settings,
      children: settingsChildren,
    },
  ];

  return (
    <div className="h-dvh w-full bg-[#F6F5F0] flex flex-col overflow-hidden">
      <StoreManagementTopBar
        user={user}
        isOnline={isOnline}
        onToggleOnline={onToggleOnline}
        onBackToMenu={onBackToMenu}
        onLogout={handleLogoutClick}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
      />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <StoreManagementSidebar
          navItems={navItems}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        <main className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-6">
          <div className="mx-auto max-w-[1160px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
