import { useMemo } from 'react';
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
import { Outlet } from 'react-router-dom';
import {
  StoreManagementSidebar,
  type StoreManagementNavItem,
} from '@/src/components/store-management/layout/StoreManagementSidebar';
import { StoreManagementTopBar } from '@/src/components/top-bar/StoreManagementTopBar';
import { useCatalog } from '@/src/context/CatalogContext';
import { useInventory } from '@/src/context/InventoryContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { BRANCHES } from '@/src/data/accounts';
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
  const { products } = useCatalog();
  const { stockTransfers } = useInventory();
  const { openConfirmDialog } = useUiFeedback();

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

  const navItems: StoreManagementNavItem[] = [
    {
      id: 'dashboard',
      to: '/admin/dashboard',
      label: 'Dashboard Analitik',
      icon: BarChart3,
    },
    {
      id: 'transactions',
      to: '/admin/transactions',
      label: 'Riwayat Transaksi',
      icon: ClipboardList,
    },
    {
      id: 'products',
      to: '/admin/products',
      label: 'Manajemen Barang & Harga',
      icon: Package,
    },
    {
      id: 'stock',
      to: '/admin/stock',
      label: 'Stok, Terima & Opname',
      icon: Boxes,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: 'transfers',
      to: '/admin/transfers',
      label: 'Transfer Antar-Cabang',
      icon: ArrowLeftRight,
      badge: pendingTransferCount > 0 ? pendingTransferCount : undefined,
    },
    {
      id: 'suppliers',
      to: '/admin/suppliers',
      label: 'Supplier & Tim Sales',
      icon: Building2,
    },
    {
      id: 'customers',
      to: '/admin/customers',
      label: 'Pelanggan & Top Spender',
      icon: Users,
    },
    {
      id: 'settings',
      to: '/admin/settings',
      label: 'Pengaturan & Pengguna',
      icon: Settings,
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
      />

      <div className="flex flex-1 min-h-0 flex-col overflow-hidden lg:flex-row">
        <StoreManagementSidebar navItems={navItems} />

        <main className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-6">
          <div className="mx-auto max-w-[1160px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
