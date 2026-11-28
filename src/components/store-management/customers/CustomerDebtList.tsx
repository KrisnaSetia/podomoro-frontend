import { CheckCircle2, CreditCard } from 'lucide-react';
import type { Transaction } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

interface CustomerDebtListProps {
  debtTransactions: Transaction[];
  totalOutstandingDebt: number;
  onOpenInstallmentModal: (trx: Transaction) => void;
}

export function CustomerDebtList({
  debtTransactions,
  totalOutstandingDebt,
  onOpenInstallmentModal,
}: CustomerDebtListProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#FCFBF8] border border-[#DFE5DC] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#526B65]">
            Total Piutang Aktif ({debtTransactions.length} Nota)
          </p>
          <p className="text-2xl font-extrabold text-[#1C342C] tabular-nums mt-0.5">
            {formatRupiah(totalOutstandingDebt)}
          </p>
        </div>
        <p className="text-xs text-[#6F866C]">
          Mencatat cicilan otomatis mengurangi sisa piutang dan mengubah status menjadi Lunas saat Rp 0
        </p>
      </div>

      {debtTransactions.length === 0 ? (
        <div className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-12 text-center">
          <CheckCircle2 className="w-10 h-10 text-[#506F57] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1C342C]">
            Tidak ada piutang tempo aktif
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {debtTransactions.map((trx) => (
            <article
              key={trx.id}
              className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 flex flex-wrap items-center justify-between gap-4 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)]"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#1C342C] text-[#FCFBF8] text-[11px] font-bold">
                    {trx.branchId}
                  </span>
                  <span className="text-sm font-bold text-[#1C342C]">
                    {trx.customer?.name ?? 'Pelanggan'}
                  </span>
                  <span className="text-xs text-[#6F866C] font-mono">
                    {trx.receiptNumber}
                  </span>
                </div>
                <p className="text-xs text-[#526B65] tabular-nums">
                  {trx.createdAt} · Total Nota {formatRupiah(trx.total)} · Sudah
                  Dibayar {formatRupiah(trx.amountPaid)}
                </p>
                {trx.debtPayments && trx.debtPayments.length > 0 && (
                  <p className="text-[11px] text-[#506F57] font-semibold">
                    Riwayat cicilan: {trx.debtPayments.length} kali pembayaran
                  </p>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right tabular-nums">
                  <p className="text-[11px] font-semibold text-[#6F866C]">
                    Sisa Piutang
                  </p>
                  <p className="text-lg font-extrabold text-amber-800">
                    {formatRupiah(trx.remainingDebt)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenInstallmentModal(trx)}
                  className="min-h-[46px] px-5 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Catat Cicilan</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
