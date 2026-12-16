import {
  ArrowRight,
  Clock,
  Package,
  Receipt,
  RotateCcw,
  UserRound,
} from 'lucide-react';
import { useSettings } from '@/src/context/SettingsContext';
import type { StockTransfer } from '@/src/types/pos';

interface TransferDetailPanelContentProps {
  transfer: StockTransfer;
}

export function TransferDetailPanelContent({
  transfer,
}: TransferDetailPanelContentProps) {
  const { getBranchInfo } = useSettings();
  const fromBranch = getBranchInfo(transfer.fromBranchId);
  const toBranch = getBranchInfo(transfer.toBranchId);
  const isRefund = transfer.status === 'REFUND';

  return (
    <div className="space-y-4">
      {/* Rute Cabang */}
      <div className="rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] p-3.5 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F866C]">
          Rute Perpindahan Stok
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1.5 rounded-xl bg-[#EFEFE8] border border-[#DFE5DC] text-[#435B4D]">
            {fromBranch.name}
          </span>
          <ArrowRight className="w-4 h-4 text-[#506F57] shrink-0" />
          <span className="px-3 py-1.5 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C]">
            {toBranch.name}
          </span>
        </div>
      </div>

      {/* Barang & Jumlah */}
      <div className="rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] p-3.5 space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F866C] inline-flex items-center gap-1.5">
          <Package className="w-3.5 h-3.5 text-[#506F57]" />
          <span>Barang &amp; Jumlah Dipindahkan</span>
        </p>
        <p className="text-sm font-extrabold text-[#1C342C]">
          {transfer.variantName && !transfer.productName.includes(transfer.variantName)
            ? `${transfer.productName} - ${transfer.variantName}`
            : transfer.productName}
        </p>
        <p className="text-xs font-bold text-[#506F57] tabular-nums">
          {transfer.qty} {transfer.unitLabel}{' '}
          <span className="font-medium text-[#6F866C]">
            (= {transfer.totalBaseUnits.toLocaleString('id-ID')} unit dasar)
          </span>
        </p>
      </div>

      {/* Metadata Nota, Kasir & Waktu */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] p-3.5 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F866C] inline-flex items-center gap-1.5">
            <Receipt className="w-3.5 h-3.5 text-[#506F57]" />
            <span>Nota Pemicu POS</span>
          </p>
          <p className="text-sm font-extrabold font-mono text-[#1C342C]">
            {transfer.receiptNumber}
          </p>
          <p className="text-[11px] text-[#526B65] tabular-nums inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-[#6F866C]" />
            <span>{transfer.createdAt}</span>
          </p>
        </div>

        <div className="rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] p-3.5 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F866C] inline-flex items-center gap-1.5">
            <UserRound className="w-3.5 h-3.5 text-[#506F57]" />
            <span>Kasir Peminta</span>
          </p>
          <p className="text-sm font-bold text-[#1C342C]">
            {transfer.requestedBy}
          </p>
          {transfer.loggedInSenderName &&
            transfer.loggedInSenderName !== transfer.requestedBy && (
              <p className="text-[11px] font-semibold text-[#506F57]">
                Akun Login: {transfer.loggedInSenderName}
              </p>
            )}
        </div>
      </div>

      {/* Info Refund atau Catatan */}
      {isRefund ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs font-semibold text-amber-900 flex items-start gap-2">
          <RotateCcw className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            Transaksi pemicu telah diretur/void di POS. Stok barang layak jual
            tetap tersimpan di cabang penerima ({toBranch.name}) dan tidak
            dikembalikan ke {fromBranch.name}.
          </span>
        </div>
      ) : (
        transfer.note && (
          <div className="rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F866C] mb-1">
              Catatan
            </p>
            <p className="text-xs text-[#435B4D] leading-relaxed">
              {transfer.note}
            </p>
          </div>
        )
      )}
    </div>
  );
}
