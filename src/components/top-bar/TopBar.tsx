import { LogOut, Store, User, Wifi, WifiOff } from 'lucide-react';
import { useSession } from '@/src/context/SessionContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { getRoleLabel } from '@/src/domain/rbac';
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
  const { openConfirmDialog } = useUiFeedback();
  const { deviceBinding } = useSession();
  const { storeProfile, getBranchInfo } = useSettings();
  const boundBranch = deviceBinding
    ? getBranchInfo(deviceBinding.branchId)
    : user.branchId
      ? getBranchInfo(user.branchId)
      : null;

  const handleLogoutClick = () => {
    openConfirmDialog({
      title: 'Konfirmasi Keluar Akun',
      message: `Anda akan keluar dari akun ${user.fullName} dan kembali ke layar Login Akun.`,
      confirmLabel: 'Ya, Keluar',
      cancelLabel: 'Batal',
      tone: 'danger',
      onConfirm: onLogout,
    });
  };

  return (
    <header className="w-full min-h-[64px] bg-[#FCFBF8] border-b border-[#DFE5DC] px-3 sm:px-6 lg:px-8 py-2 sm:py-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4 shrink-0 shadow-[0_2px_10px_-6px_rgba(28,52,44,0.08)]">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-[#1C342C] text-[#FCFBF8] flex items-center justify-center shrink-0 overflow-hidden border border-[#DFE5DC]">
          {storeProfile.logoUrl ? (
            <img
              src={storeProfile.logoUrl}
              alt={storeProfile.storeName}
              className="w-full h-full object-cover"
            />
          ) : (
            <Store className="w-5 h-5" aria-hidden="true" />
          )}
        </div>
        <span className="text-base sm:text-lg font-bold tracking-tight text-[#1C342C] whitespace-nowrap truncate max-w-[180px] sm:max-w-[260px]">
          {storeProfile.storeName}
        </span>

        {/* Strictly show branch badge ONLY for branch-bound Cashiers; omit for Admin Pusat */}
        {boundBranch && (
          <span className="min-w-0 px-2.5 sm:px-3 py-1 rounded-full bg-[#EFEFE8] border border-[#DFE5DC] text-[#435B4D] text-[11px] sm:text-xs font-medium truncate max-w-[160px] sm:max-w-none" title={boundBranch.name}>
            {boundBranch.name}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3 ml-auto max-w-full">
        <button
          type="button"
          onClick={onToggleOnline}
          aria-label={isOnline ? 'Terhubung' : 'Offline'}
          title="Klik untuk simulasi status koneksi Online / Offline"
          className={`min-h-[44px] px-2.5 min-[360px]:px-4 rounded-full text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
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
          <span className="hidden min-[360px]:inline">{isOnline ? 'Terhubung' : 'Offline'}</span>
        </button>

        <div className="h-6 w-px bg-[#DFE5DC]" aria-hidden="true" />

        <div className="inline-flex min-w-0 items-center gap-2 px-1 sm:px-2 text-sm font-semibold text-[#1C342C]">
          <User className="w-4 h-4 text-[#506F57] shrink-0" aria-hidden="true" />
          <span className="truncate">{user.name}</span>
          <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[10px] font-bold text-[#1C342C]">
            {getRoleLabel(user.role)}
          </span>
        </div>

        <button
          type="button"
          onClick={handleLogoutClick}
          aria-label="Keluar"
          className="min-h-[44px] px-2.5 min-[360px]:px-4 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#435B4D] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden min-[360px]:inline">Keluar</span>
        </button>
      </div>
    </header>
  );
}
