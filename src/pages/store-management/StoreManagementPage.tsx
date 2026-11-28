import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Building2,
  ClipboardList,
  Package,
  Settings,
  Users,
} from 'lucide-react';
import {
  StoreManagementSidebar,
  type StoreManagementMenuId,
  type StoreManagementNavItem,
} from '@/src/components/store-management/layout/StoreManagementSidebar';
import { StoreManagementTopBar } from '@/src/components/top-bar/StoreManagementTopBar';
import { useStore } from '@/src/context/StoreContext';
import { BRANCHES } from '@/src/data/accounts';
import { CustomersDebtPage } from '@/src/pages/store-management/CustomersDebtPage';
import { DashboardPage } from '@/src/pages/store-management/DashboardPage';
import { MasterProductsPage } from '@/src/pages/store-management/MasterProductsPage';
import { SettingsUsersPage } from '@/src/pages/store-management/SettingsUsersPage';
import { StockManagementPage } from '@/src/pages/store-management/StockManagementPage';
import { StoreTransactionsPage } from '@/src/pages/store-management/StoreTransactionsPage';
import { SuppliersPage } from '@/src/pages/store-management/SuppliersPage';
import { TransferStockPage } from '@/src/pages/store-management/TransferStockPage';
import type { UserAccount } from '@/src/types/auth';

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
  const { products, stockTransfers, reviewFlags, openConfirmDialog } = useStore();
  const [activeMenu, setActiveMenu] = useState<StoreManagementMenuId>('dashboard');

  const handleLogoutClick = () => {
    openConfirmDialog({
      title: 'Konfirmasi Keluar Akun',
      message: `Anda akan keluar dari akun ${user.fullName} dan kembali ke layar Login.`,
      confirmLabel: 'Ya, Keluar',
      cancelLabel: 'Batal',
      tone: 'danger',
      onConfirm: onLogout,
    });
  };

  const lowStockCount = useMemo(() => {
    let count = 0;
    for (const prod of products) {
      for (const b of BRANCHES) {
        if ((prod.stockByBranch[b.id] ?? 0) <= prod.minStockBase) {
          count += 1;
        }
      }
    }
    return count;
  }, [products]);

  const pendingTransferCount = useMemo(
    () => stockTransfers.filter((t) => t.status === 'IN_TRANSIT').length,
    [stockTransfers]
  );

  const unresolvedOfflineFlags = useMemo(
    () => reviewFlags.filter((f) => !f.resolved).length,
    [reviewFlags]
  );

  const navItems: StoreManagementNavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard Analitik',
      icon: BarChart3,
      badge: unresolvedOfflineFlags > 0 ? unresolvedOfflineFlags : undefined,
    },
    { id: 'transactions', label: 'Riwayat Transaksi', icon: ClipboardList },
    { id: 'products', label: 'Manajemen Barang & Harga', icon: Package },
    {
      id: 'stock',
      label: 'Stok, Terima & Opname',
      icon: Boxes,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: 'transfers',
      label: 'Transfer Antar-Cabang',
      icon: ArrowLeftRight,
      badge: pendingTransferCount > 0 ? pendingTransferCount : undefined,
    },
    { id: 'suppliers', label: 'Supplier & Tim Sales', icon: Building2 },
    { id: 'customers', label: 'Pelanggan & Piutang', icon: Users },
    { id: 'settings', label: 'Pengaturan & Pengguna', icon: Settings },
  ];

  return (
    <div className="h-screen w-full bg-[#F6F5F0] flex flex-col overflow-hidden">
      <StoreManagementTopBar
        user={user}
        isOnline={isOnline}
        onToggleOnline={onToggleOnline}
        onBackToMenu={onBackToMenu}
        onLogout={handleLogoutClick}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <StoreManagementSidebar
          navItems={navItems}
          activeMenu={activeMenu}
          onSelectMenu={setActiveMenu}
        />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-[1160px] mx-auto">
            {activeMenu === 'dashboard' && <DashboardPage />}
            {activeMenu === 'transactions' && <StoreTransactionsPage />}
            {activeMenu === 'products' && <MasterProductsPage />}
            {activeMenu === 'stock' && <StockManagementPage user={user} />}
            {activeMenu === 'transfers' && <TransferStockPage />}
            {activeMenu === 'suppliers' && <SuppliersPage />}
            {activeMenu === 'customers' && <CustomersDebtPage />}
            {activeMenu === 'settings' && <SettingsUsersPage />}
          </div>
        </main>
      </div>
    </div>
  );
}
