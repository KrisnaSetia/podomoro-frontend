import {useSales} from '@/src/context/SalesContext';
import {
  ArrowLeft,
  Building2,
  History,
  Menu,
  Power,
  Settings,
  Store,
  User,
} from 'lucide-react';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import { useSettings } from '@/src/context/SettingsContext';
import { canSwitchPosBranch } from '@/src/domain/rbac';
import type { BranchId, UserAccount } from '@/src/types/auth';

interface PosTopBarProps {
  user: UserAccount;
  activeBranchId: BranchId;
  isOnline: boolean;
  activeView: 'cashier' | 'history';
  onChangeBranch: (branchId: BranchId) => void;
  onBackToMenu: () => void;
  onBackToCashier: () => void;
  onToggleOnline: () => void;
  onToggleHistory: () => void;
  onOpenDeviceSettings: () => void;
  onLogout: () => void;
}

export function PosTopBar({
  user,
  activeBranchId,
  isOnline,
  activeView,
  onChangeBranch,
  onBackToMenu,
  onBackToCashier,
  onToggleOnline,
  onToggleHistory,
  onOpenDeviceSettings,
  onLogout,
}: PosTopBarProps) {
  const { branchSettings, storeProfile, activeBranches, getBranchInfo } =
    useSettings();
  const {pendingOfflineCount,sync,syncError,syncing}=useSales();
  const deviceCfg = branchSettings[activeBranchId];
  const printerOk = deviceCfg?.printerConnected ?? true;
  const canSwitchBranch = canSwitchPosBranch(user.role);
  const activeBranchInfo = getBranchInfo(activeBranchId);

  return (
    <header className="w-full min-h-[56px] sm:min-h-[64px] bg-[#F6F5F0] px-3 sm:px-4 py-2 sm:py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 shrink-0">
      {/* Left Navigation & Branch */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 w-full sm:w-auto sm:flex-1">
        {activeView === 'history' ? (
          <button
            type="button"
            onClick={onBackToCashier}
            className="h-9 sm:h-10 px-3 sm:px-3.5 rounded-full bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-semibold inline-flex items-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Kembali ke Kasir</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onBackToMenu}
            title="Kembali ke Menu Utama"
            aria-label="Menu Utama"
            className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-full bg-[#FCFBF8] border border-[#DFE5DC] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] text-xs font-semibold inline-flex items-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_2px_8px_-4px_rgba(28,52,44,0.08)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
          >
            <Menu className="w-4 h-4 text-[#506F57] shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">Menu</span>
          </button>
        )}

        {activeView === 'history' && (
          <div className="hidden md:flex items-center gap-2 pl-1">
            <div className="w-8 h-8 rounded-full bg-[#1C342C] text-[#FCFBF8] flex items-center justify-center shrink-0 overflow-hidden border border-[#DFE5DC]">
              {storeProfile.logoUrl ? (
                <img
                  src={storeProfile.logoUrl}
                  alt={storeProfile.storeName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Store className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
            <span className="text-sm font-bold tracking-tight text-[#1C342C] whitespace-nowrap truncate max-w-[180px]">
              {storeProfile.storeName}
            </span>
          </div>
        )}

        {/* Branch Picker Pill (Owner bebas pindah cabang; Admin & Kasir terkunci ke cabang perangkat) */}
        {canSwitchBranch ? (
          <SelectDropdown<BranchId>
            value={activeBranchId}
            onChange={onChangeBranch}
            ariaLabel="Pilih cabang operasional kasir"
            title="Ganti cabang operasional POS"
            variant="soft"
            size="md"
            leadingIcon={<Building2 className="w-3.5 h-3.5" aria-hidden="true" />}
            options={activeBranches.map((branch) => ({
              value: branch.id,
              label: branch.name,
              description: branch.address,
            }))}
            className="min-w-0 flex-1 sm:flex-initial sm:w-[225px]"
          />
        ) : (
          <div
            title={`Cabang POS terkunci pada perangkat ini: ${activeBranchInfo.name}`}
            className="h-9 sm:h-10 px-3 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-xs font-semibold inline-flex items-center gap-1.5 min-w-0 max-w-[225px]"
          >
            <Building2 className="w-3.5 h-3.5 text-[#506F57] shrink-0" aria-hidden="true" />
            <span className="truncate">{activeBranchInfo.name}</span>
          </div>
        )}
      </div>

      {/* Right Operational Controls */}
      <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0">
        {activeView === 'cashier' && (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onToggleHistory}
              title="Riwayat Transaksi Cabang"
              aria-label="Riwayat Transaksi"
              className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full bg-[#FCFBF8] text-[#1C342C] border border-[#DFE5DC] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_2px_8px_-4px_rgba(28,52,44,0.06)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
            >
              <History className="w-3.5 h-3.5 text-[#506F57] shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Riwayat</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto sm:ml-0">
          {pendingOfflineCount>0 && <button type="button" onClick={()=>void sync()} disabled={!isOnline||syncing}
            title={syncError || "Sinkronkan transaksi tertunda"}
            className="rounded-full bg-amber-100 text-amber-900 px-2 py-1 text-xs font-bold disabled:cursor-not-allowed">
            {syncing?'Sinkron…':syncError?'Ulangi':'Tertunda'} {pendingOfflineCount}
          </button>}
          {/* Online / Offline Status Pill */}
          <button
            type="button"
            onClick={onToggleOnline}
            title="Klik untuk simulasi status koneksi Online / Offline"
            className={`h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_2px_8px_-4px_rgba(28,52,44,0.06)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
              isOnline
                ? 'bg-[#FCFBF8] text-[#1C342C] border border-[#A9CD9E] hover:bg-[#EAF3E7]'
                : 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isOnline ? 'bg-emerald-600' : 'bg-amber-600'
              }`}
            />
            <span>{isOnline ? 'Online' : 'Offline'}</span>
          </button>

          {/* Device Settings */}
          <button
            type="button"
            onClick={onOpenDeviceSettings}
            title="Pengaturan Perangkat (Printer & Barcode Scanner)"
            aria-label="Pengaturan Perangkat Kasir"
            className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] flex items-center justify-center transition-colors shrink-0 cursor-pointer shadow-[0_2px_8px_-4px_rgba(28,52,44,0.06)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
          >
            <Settings className="w-4 h-4 text-[#506F57]" aria-hidden="true" />
            <span
              className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-[#FCFBF8] ${
                printerOk ? 'bg-emerald-600' : 'bg-red-600'
              }`}
            />
          </button>

          {/* User + Logout Power Pill */}
          <div className="inline-flex items-center gap-1 pl-2 sm:pl-2.5 pr-1 py-0.5 sm:py-1 rounded-full bg-[#FCFBF8] border border-[#DFE5DC] shadow-[0_2px_8px_-4px_rgba(28,52,44,0.06)]">
            <User className="w-3.5 h-3.5 text-[#506F57] shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#1C342C] whitespace-nowrap pr-1 hidden sm:inline">
              {user.name}
            </span>
            <button
              type="button"
              onClick={onLogout}
              title="Keluar Akun"
              aria-label="Keluar Akun"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#F6F5F0] hover:bg-red-50 text-[#435B4D] hover:text-red-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <Power className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
