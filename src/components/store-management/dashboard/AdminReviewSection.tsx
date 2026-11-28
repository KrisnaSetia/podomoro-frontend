import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  RotateCcw,
  WifiOff,
} from 'lucide-react';
import { getBranchById } from '@/src/data/accounts';
import type { BranchId } from '@/src/types/auth';
import type { AdminReviewFlag, Transaction } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

interface AdminReviewSectionProps {
  negoTrx: Transaction[];
  returnVoidTrx: Transaction[];
  tempoTrx: Transaction[];
  lowStocks: { productName: string; branchId: BranchId; stockText: string }[];
  offlineFlags: AdminReviewFlag[];
  onToggleFlagResolved: (flag: AdminReviewFlag) => void;
}

export function AdminReviewSection({
  negoTrx,
  returnVoidTrx,
  tempoTrx,
  lowStocks,
  offlineFlags,
  onToggleFlagResolved,
}: AdminReviewSectionProps) {
  return (
    <section className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)]">
      <div className="mb-4">
        <h2 className="text-base font-bold text-[#1C342C]">
          Daftar Tinjauan Admin
        </h2>
        <p className="text-xs text-[#6F866C]">
          Pengawasan transaksi harga kesepakatan, retur/void, piutang tempo, dan stok menipis
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Harga Nego */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/55 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-900 inline-flex items-center gap-1.5">
              <ArrowUpRight className="w-4 h-4" />
              Harga Nego / Seadanya
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold tabular-nums">
              {negoTrx.length}
            </span>
          </div>
          {negoTrx.length === 0 ? (
            <p className="text-xs text-amber-800/75">Tidak ada transaksi nego.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-amber-950">
              {negoTrx.slice(0, 3).map((t) => (
                <li key={t.id} className="truncate">
                  <span className="font-bold">{t.branchId}</span> · {t.receiptNumber} ({t.cashierName})
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Retur / Void */}
        <div className="rounded-xl border border-red-200 bg-red-50/55 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-red-900 inline-flex items-center gap-1.5">
              <RotateCcw className="w-4 h-4" />
              Retur / Void Nota
            </span>
            <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-900 text-xs font-extrabold tabular-nums">
              {returnVoidTrx.length}
            </span>
          </div>
          {returnVoidTrx.length === 0 ? (
            <p className="text-xs text-red-800/75">Tidak ada retur atau void.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-red-950">
              {returnVoidTrx.slice(0, 3).map((t) => (
                <li key={t.id} className="truncate">
                  <span className="font-bold">{t.branchId}</span> · {t.receiptNumber} ({t.status})
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Piutang Tempo */}
        <div className="rounded-xl border border-[#C8D5D9] bg-[#E5EDF0]/65 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#1C342C] inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#435B4D]" />
              Piutang Tempo Aktif
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#FCFBF8] text-[#1C342C] text-xs font-extrabold tabular-nums">
              {tempoTrx.length}
            </span>
          </div>
          {tempoTrx.length === 0 ? (
            <p className="text-xs text-[#526B65]">Semua tagihan sudah lunas.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-[#1C342C] tabular-nums">
              {tempoTrx.slice(0, 3).map((t) => (
                <li key={t.id} className="truncate">
                  <span className="font-bold">{t.customer?.name ?? 'Pelanggan'}</span> · Sisa{' '}
                  {formatRupiah(t.remainingDebt)}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Stok Menipis */}
        <div className="rounded-xl border border-[#A9CD9E] bg-[#EAF3E7]/70 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#1C342C] inline-flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#506F57]" />
              Stok Menipis Cabang
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#1C342C] text-[#FCFBF8] text-xs font-extrabold tabular-nums">
              {lowStocks.length}
            </span>
          </div>
          {lowStocks.length === 0 ? (
            <p className="text-xs text-[#526B65]">Semua stok cabang aman.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-[#1C342C]">
              {lowStocks.slice(0, 3).map((s) => (
                <li key={`${s.branchId}-${s.productName}`} className="truncate">
                  <span className="font-bold">{getBranchById(s.branchId).shortCode}</span> ·{' '}
                  {s.productName} ({s.stockText})
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Peringatan Operasional: Mode Offline & Selisih Transfer Stok */}
      <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50/60 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-800 shrink-0" />
            <span className="text-xs font-bold text-amber-950">
              Peringatan Operasional (Mode Offline &amp; Selisih Transfer Stok)
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-xs font-extrabold tabular-nums">
            {offlineFlags.filter((f) => !f.resolved).length} Belum Ditinjau
          </span>
        </div>

        {offlineFlags.length === 0 ? (
          <p className="text-xs text-amber-900/75">
            Belum ada peringatan Mode Offline maupun selisih terima transfer antar-cabang.
          </p>
        ) : (
          <div className="space-y-2">
            {offlineFlags.map((flag) => {
              const isTransferShortage = flag.category === 'transfer_shortage';
              return (
                <div
                  key={flag.id}
                  className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 ${
                    flag.resolved
                      ? 'bg-[#FCFBF8] border-[#DFE5DC] opacity-70'
                      : isTransferShortage
                      ? 'bg-[#FFFFFF] border-red-300'
                      : 'bg-[#FFFFFF] border-amber-300'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#1C342C] text-[#FCFBF8] text-[10px] font-bold">
                        {flag.branchId}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                          isTransferShortage
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {isTransferShortage ? (
                          <ArrowLeftRight className="w-3 h-3" />
                        ) : (
                          <WifiOff className="w-3 h-3" />
                        )}
                        <span>
                          {isTransferShortage ? 'Selisih Transfer' : 'Mode Offline'}
                        </span>
                      </span>
                      <span className="text-xs font-bold text-[#1C342C]">
                        {flag.title}
                      </span>
                      <span className="text-[11px] text-[#6F866C] tabular-nums">
                        · {flag.createdAt} · {flag.actorName}
                      </span>
                    </div>
                    <p className="text-xs text-[#526B65] mt-0.5">
                      {flag.detail}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleFlagResolved(flag)}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                      flag.resolved
                        ? 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]'
                        : 'bg-amber-700 hover:bg-amber-800 text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{flag.resolved ? 'Sudah Ditinjau' : 'Tandai Ditinjau'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
