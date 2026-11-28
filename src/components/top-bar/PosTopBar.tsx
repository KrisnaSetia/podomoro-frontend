import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  History,
  LogOut,
  Settings,
  Store,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import { BRANCHES, STORE_INFO } from '@/src/data/accounts';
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
  onOpenTransferModal: () => void;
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
  onOpenTransferModal,
  onOpenDeviceSettings,
  onLogout,
}: PosTopBarProps) {
  const { branchSettings, stockTransfers } = useStore();
  const deviceCfg = branchSettings[activeBranchId];
  const printerOk = deviceCfg?.printerConnected ?? true;
  const incomingTransferCount = stockTransfers.filter(
    (t) => t.toBranchId === activeBranchId && t.status === 'IN_TRANSIT'
  ).length;

  return (
    <header className="w-full h-16 bg-[#FCFBF8] border-b border-[#DFE5DC] px-5 flex items-center justify-between gap-4 shrink-0 shadow-[0_2px_10px_-6px_rgba(28,52,44,0.08)]">
      <div className="flex items-center gap-3 min-w-0">
        {activeView === 'history' ? (
          <button
            type="button"
            onClick={onBackToCashier}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Kembali ke Kasir</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onBackToMenu}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Menu Utama</span>
          </button>
        )}

        <div className="h-6 w-px bg-[#DFE5DC] shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#1C342C] text-[#FCFBF8] flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="text-base font-bold tracking-tight text-[#1C342C] whitespace-nowrap">
            {STORE_INFO.name}
          </span>

          <div className="relative inline-flex items-center">
            <Building2
              className="w-4 h-4 text-[#506F57] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <select
              aria-label="Pilih cabang operasional kasir"
              title="Ganti cabang operasional POS"
              value={activeBranchId}
              onChange={(e) => onChangeBranch(e.target.value as BranchId)}
              className="min-h-[44px] pl-9 pr-8 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#506F57] cursor-pointer"
            >
              {BRANCHES.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleOnline}
          title="Klik untuk simulasi status koneksi Online / Offline"
          className={`min-h-[44px] px-3.5 rounded-full text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
            isOnline
              ? 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E] hover:bg-[#DCECD7]'
              : 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
          }`}
        >
          {isOnline ? (
            <Wifi className="w-4 h-4 text-[#506F57] shrink-0" aria-hidden="true" />
          ) : (
            <WifiOff className="w-4 h-4 text-amber-800 shrink-0" aria-hidden="true" />
          )}
          <span>{isOnline ? 'Terhubung' : 'Offline'}</span>
        </button>

        {activeView === 'cashier' && (
          <>
            <button
              type="button"
              onClick={onOpenTransferModal}
              className="relative min-h-[44px] px-3.5 rounded-xl bg-[#FCFBF8] text-[#1C342C] border border-[#DFE5DC] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
            >
              <ArrowLeftRight className="w-4 h-4 text-[#506F57] shrink-0" aria-hidden="true" />
              <span>Transfer Stok</span>
              {incomingTransferCount > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-extrabold inline-flex items-center justify-center tabular-nums">
                  {incomingTransferCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleHistory}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E] hover:bg-[#DCECD7] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
            >
              <History className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Riwayat Transaksi</span>
            </button>
          </>
        )}

        {/* Pengaturan Perangkat (Printer & Barcode Scanner) */}
        <button
          type="button"
          onClick={onOpenDeviceSettings}
          title="Pengaturan Perangkat (Printer & Barcode Scanner)"
          aria-label="Pengaturan Perangkat Kasir"
          className="relative w-11 h-11 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] flex items-center justify-center transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
        >
          <Settings className="w-5 h-5 text-[#506F57]" aria-hidden="true" />
          <span
            className={`absolute top-2 right-2 w-2 h-2 rounded-full ring-2 ring-[#FCFBF8] ${
              printerOk ? 'bg-emerald-600' : 'bg-red-600'
            }`}
          />
        </button>

        <div className="h-6 w-px bg-[#DFE5DC]" aria-hidden="true" />

        <div className="inline-flex items-center gap-1.5 px-1.5 text-sm font-semibold text-[#1C342C] whitespace-nowrap">
          <User className="w-4 h-4 text-[#506F57] shrink-0" aria-hidden="true" />
          <span>{user.name}</span>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#435B4D] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </header>
  );
}
