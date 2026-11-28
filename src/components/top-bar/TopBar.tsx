import { LogOut, Store, User, Wifi, WifiOff } from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import { STORE_INFO, getBranchById } from '@/src/data/accounts';
import type { UserAccount } from '@/src/types/auth';

interface TopBarProps {
  user: UserAccount;
  isOnline: boolean;
  onToggleOnline: () => void;
  onLogout: () => void;
}

export function TopBar({
  user,
  isOnline,
  onToggleOnline,
  onLogout,
}: TopBarProps) {
  const { openConfirmDialog } = useStore();
  const boundBranch = user.branchId ? getBranchById(user.branchId) : null;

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

  return (
    <header className="w-full h-16 bg-[#FCFBF8] border-b border-[#DFE5DC] px-6 lg:px-8 flex items-center justify-between gap-6 shrink-0 shadow-[0_2px_10px_-6px_rgba(28,52,44,0.08)]">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-[#1C342C] text-[#FCFBF8] flex items-center justify-center shrink-0">
          <Store className="w-5 h-5" aria-hidden="true" />
        </div>
        <span className="text-lg font-bold tracking-tight text-[#1C342C] whitespace-nowrap">
          {STORE_INFO.name}
        </span>

        {/* Strictly show branch badge ONLY for branch-bound Cashiers; omit for Admin Pusat */}
        {boundBranch && (
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EFEFE8] border border-[#DFE5DC] text-[#435B4D] text-xs font-medium whitespace-nowrap">
            {boundBranch.name}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleOnline}
          title="Klik untuk simulasi status koneksi Online / Offline"
          className={`min-h-[44px] px-4 rounded-full text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
            isOnline
              ? 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E] hover:bg-[#DCECD7]'
              : 'bg-[#E5EDF0] text-[#526B65] border border-[#C8D5D9] hover:bg-[#D8E3E7]'
          }`}
        >
          {isOnline ? (
            <Wifi className="w-4 h-4 text-[#506F57] shrink-0" aria-hidden="true" />
          ) : (
            <WifiOff className="w-4 h-4 text-[#526B65] shrink-0" aria-hidden="true" />
          )}
          <span>{isOnline ? 'Terhubung' : 'Offline'}</span>
        </button>

        <div className="h-6 w-px bg-[#DFE5DC]" aria-hidden="true" />

        <div className="inline-flex items-center gap-2 px-2 text-sm font-semibold text-[#1C342C] whitespace-nowrap">
          <User className="w-4 h-4 text-[#506F57] shrink-0" aria-hidden="true" />
          <span>{user.name}</span>
        </div>

        <button
          type="button"
          onClick={handleLogoutClick}
          className="min-h-[44px] px-4 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#435B4D] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </header>
  );
}
