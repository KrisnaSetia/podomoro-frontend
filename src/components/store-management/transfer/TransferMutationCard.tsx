import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Truck,
  UserCheck,
  UserRound,
} from 'lucide-react';
import { getBranchById } from '@/src/data/accounts';
import type { StockTransfer } from '@/src/types/pos';

export function hasTransferShortage(trf: StockTransfer): boolean {
  return (
    trf.status === 'RECEIVED' &&
    trf.receivedQty !== undefined &&
    trf.receivedQty < trf.qty
  );
}

interface TransferMutationCardProps {
  transfer: StockTransfer;
}

export function TransferMutationCard({ transfer }: TransferMutationCardProps) {
  const fromBranch = getBranchById(transfer.fromBranchId);
  const toBranch = getBranchById(transfer.toBranchId);
  const isReceived = transfer.status === 'RECEIVED';
  const effectiveReceivedQty = isReceived
    ? transfer.receivedQty ?? transfer.qty
    : null;
  const shortage = hasTransferShortage(transfer);
  const shortageQty =
    shortage && effectiveReceivedQty !== null
      ? Number((transfer.qty - effectiveReceivedQty).toFixed(2))
      : 0;

  return (
    <article
      className={`bg-[#FCFBF8] rounded-2xl border p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] space-y-4 ${
        shortage ? 'border-red-300' : 'border-[#DFE5DC]'
      }`}
    >
      {/* Card Top Row: Code, Status Pill, Shortage Warning Badge, Timestamp */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#526B65]">
              {transfer.transferCode}
            </span>

            {isReceived ? (
              <span className="px-2.5 py-0.5 rounded-full border border-[#A9CD9E] bg-[#EAF3E7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#506F57]" />
                <span>RECEIVED • Selesai Diterima</span>
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full border border-sky-200 bg-sky-50 text-sky-900 text-xs font-bold inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-sky-700" />
                <span>IN_TRANSIT • Dalam Pengiriman</span>
              </span>
            )}

            {shortage && (
              <span className="px-2.5 py-0.5 rounded-full border border-red-300 bg-red-600 text-[#FCFBF8] text-xs font-extrabold inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Selisih Barang</span>
              </span>
            )}
          </div>

          <h2 className="text-base font-extrabold text-[#1C342C]">
            {transfer.productName}
          </h2>
        </div>

        {/* Branch Route Pill */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold shrink-0">
          <span className="px-3 py-1.5 rounded-xl bg-[#EFEFE8] border border-[#DFE5DC] text-[#435B4D]">
            {fromBranch.name}
          </span>
          <ArrowRight className="w-4 h-4 text-[#506F57] shrink-0" />
          <span className="px-3 py-1.5 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C]">
            {toBranch.name}
          </span>
        </div>
      </div>

      {/* Oversight Detail Grid: Pengirim (PIN), Penerima (PIN), Jumlah Dikirim vs Diterima */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-[#ECEFE9]">
        {/* Petugas Pengirim (PIN) */}
        <div className="rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] px-3.5 py-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F866C] inline-flex items-center gap-1.5">
            <UserRound className="w-3.5 h-3.5 text-[#506F57]" />
            <span>Petugas Pengirim (PIN)</span>
          </p>
          <p className="text-sm font-bold text-[#1C342C] mt-1">
            {transfer.requestedBy}
          </p>
          {transfer.loggedInSenderName &&
            transfer.loggedInSenderName !== transfer.requestedBy && (
              <p className="text-[11px] text-[#506F57] font-semibold mt-0.5">
                Akun Login: {transfer.loggedInSenderName}
              </p>
            )}
          <p className="text-[11px] text-[#526B65] tabular-nums mt-0.5">
            Dikirim: {transfer.createdAt}
          </p>
        </div>

        {/* Petugas Penerima (PIN) */}
        <div className="rounded-xl bg-[#F6F5F0] border border-[#E8ECE5] px-3.5 py-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F866C] inline-flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-[#506F57]" />
            <span>Petugas Penerima (PIN)</span>
          </p>
          {isReceived ? (
            <>
              <p className="text-sm font-bold text-[#1C342C] mt-1">
                {transfer.receivedBy ?? '-'}
              </p>
              {transfer.loggedInReceiverName &&
                transfer.loggedInReceiverName !== transfer.receivedBy && (
                  <p className="text-[11px] text-[#506F57] font-semibold mt-0.5">
                    Akun Login: {transfer.loggedInReceiverName}
                  </p>
                )}
              <p className="text-[11px] text-[#526B65] tabular-nums mt-0.5">
                Diterima: {transfer.receivedAt ?? '-'}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-sky-900 mt-1">
                Belum Diterima
              </p>
              <p className="text-[11px] text-[#6F866C] mt-0.5">
                Menunggu konfirmasi POS {toBranch.shortCode}
              </p>
            </>
          )}
        </div>

        {/* Jumlah Dikirim vs Diterima */}
        <div
          className={`rounded-xl border px-3.5 py-2.5 tabular-nums ${
            shortage
              ? 'bg-red-50/75 border-red-200'
              : 'bg-[#F6F5F0] border-[#E8ECE5]'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F866C]">
            Jumlah Dikirim vs Diterima
          </p>
          <div className="mt-1 space-y-0.5 text-xs">
            <p className="text-[#435B4D]">
              Dikirim:{' '}
              <strong className="text-[#1C342C]">
                {transfer.qty} {transfer.unitLabel}
              </strong>{' '}
              <span className="text-[#6F866C]">
                (= {transfer.totalBaseUnits.toLocaleString('id-ID')} unit dasar)
              </span>
            </p>
            <p className="text-[#435B4D]">
              Diterima:{' '}
              {isReceived && effectiveReceivedQty !== null ? (
                <strong
                  className={shortage ? 'text-red-700' : 'text-[#506F57]'}
                >
                  {effectiveReceivedQty} {transfer.unitLabel}
                  {shortage
                    ? ` (kurang ${shortageQty} ${transfer.unitLabel})`
                    : ' (Sesuai)'}
                </strong>
              ) : (
                <span className="font-semibold text-sky-900">
                  Dalam perjalanan
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      {transfer.note && (
        <p className="text-xs text-[#526B65] italic">
          Catatan pengiriman: &ldquo;{transfer.note}&rdquo;
        </p>
      )}
    </article>
  );
}
