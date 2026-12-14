import { ArrowLeft, LogOut, Menu, Store, User, Wifi, WifiOff } from 'lucide-react';
import { useSettings } from '@/src/context/SettingsContext';
import type { UserAccount } from '@/src/types/auth';

interface StoreManagementTopBarProps {
  user: UserAccount;
  isOnline: boolean;
  onToggleOnline: () => void;
  onBackToMenu: () => void;
  onLogout: () => void;
  onOpenMobileSidebar?: () => void;
}

export function StoreManagementTopBar({
  user,
  isOnline,
  onToggleOnline,
  onBackToMenu,
  onLogout,
  onOpenMobileSidebar,
}: StoreManagementTopBarProps) {
  const { storeProfile } = useSettings();

  return (
    <header className="w-full min-h-16 bg-[#FCFBF8] border-b border-[#DFE5DC] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 shrink-0 shadow-[0_2px_10px_-6px_rgba(28,52,44,0.08)]">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {onOpenMobileSidebar && (
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Buka menu navigasi"
            className="lg:hidden min-h-[44px] w-11 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onBackToMenu}
          aria-label="Menu Utama"
          className="min-h-[44px] px-2.5 sm:px-3.5 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Menu Utama</span>
        </button>

        <div className="hidden h-6 w-px bg-[#DFE5DC] shrink-0 sm:block" aria-hidden="true" />

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="hidden w-9 h-9 rounded-lg bg-[#1C342C] text-[#FCFBF8] sm:flex items-center justify-center shrink-0 overflow-hidden border border-[#DFE5DC]">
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
          <span className="truncate text-sm sm:text-lg font-bold tracking-tight text-[#1C342C]">
            {storeProfile.storeName}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleOnline}
          aria-label={isOnline ? 'Terhubung' : 'Offline'}
          title="Klik untuk simulasi status koneksi Online / Offline"
          className={`min-h-[44px] px-2.5 sm:px-4 rounded-full text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isOnline
              ? 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E] hover:bg-[#DCECD7]'
              : 'bg-[#E5EDF0] text-[#526B65] border border-[#C8D5D9] hover:bg-[#D8E3E7]'
          }`}
        >
          {isOnline ? (
            <Wifi className="w-4 h-4 text-[#506F57] shrink-0" />
          ) : (
            <WifiOff className="w-4 h-4 text-[#526B65] shrink-0" />
          )}
          <span className="hidden sm:inline">{isOnline ? 'Terhubung' : 'Offline'}</span>
        </button>

        <div className="hidden h-6 w-px bg-[#DFE5DC] md:block" aria-hidden="true" />

        <div className="hidden md:inline-flex items-center gap-2 text-sm font-semibold text-[#1C342C] whitespace-nowrap">
          <User className="w-4 h-4 text-[#506F57] shrink-0" aria-hidden="true" />
          <span>{user.name}</span>
        </div>

        <button
          type="button"
          onClick={onLogout}
          aria-label="Keluar"
          className="min-h-[44px] px-2.5 sm:px-4 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#435B4D] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </div>
    </header>
  );
}
