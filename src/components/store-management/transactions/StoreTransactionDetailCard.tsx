import { FileText, Printer } from 'lucide-react';
import { getBranchById } from '@/src/data/accounts';
import type { Transaction } from '@/src/types/pos';
import {
  formatRupiah,
  formatUnitConversionDetail,
  formatWeightKg,
} from '@/src/utils/posHelpers';

interface StoreTransactionDetailCardProps {
  transaction: Transaction | null;
  onReprintReceipt: (trx: Transaction) => void;
}

export function StoreTransactionDetailCard({
  transaction,
  onReprintReceipt,
}: StoreTransactionDetailCardProps) {
  return (
    <div className="xl:col-span-5 bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)]">
      {!transaction ? (
        <div className="py-16 text-center text-[#6F866C]">
          <FileText className="w-9 h-9 mx-auto mb-2 opacity-60" />
          <p className="text-sm font-medium">
            Pilih transaksi untuk melihat rincian
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E8ECE5]">
            <div>
              <span className="inline-flex px-2.5 py-0.5 rounded-md bg-[#EFEFE8] border border-[#DFE5DC] text-[#435B4D] text-[11px] font-bold mb-1.5">
                {getBranchById(transaction.branchId).name}
              </span>
              <h2 className="text-lg font-bold text-[#1C342C] tabular-nums">
                {transaction.receiptNumber}
              </h2>
              <p className="text-xs text-[#526B65] mt-0.5">
                {transaction.createdAt} · Kasir {transaction.cashierName}
                {transaction.loggedInCashierName &&
                transaction.loggedInCashierName !== transaction.cashierName
                  ? ` (Akun Login: ${transaction.loggedInCashierName})`
                  : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onReprintReceipt(transaction)}
              className="min-h-[44px] px-3.5 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Salinan</span>
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-[#6F866C]">
              Rincian Barang &amp; Pengawasan Harga
            </p>
            <div className="divide-y divide-[#ECEFE9] rounded-xl border border-[#DFE5DC] bg-[#FFFFFF]">
              {transaction.items.map((item) => {
                const conv = formatUnitConversionDetail(item);
                const lineSubtotal = Math.round(item.qty * item.unitPrice);

                return (
                  <div key={item.id} className="p-3 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1C342C]">
                          {item.name}
                        </p>
                        <p className="text-xs text-[#526B65] tabular-nums">
                          {item.isBulk
                            ? formatWeightKg(item.qty)
                            : `${item.qty} ${item.unitLabel}`}{' '}
                          × {formatRupiah(item.unitPrice)}
                        </p>
                        {conv && (
                          <p className="text-[11px] font-medium text-[#506F57]">
                            Konversi: {conv}
                          </p>
                        )}
                      </div>
                      <span className="text-sm font-extrabold text-[#1C342C] tabular-nums shrink-0">
                        {formatRupiah(lineSubtotal)}
                      </span>
                    </div>

                    {item.isNegotiated && (
                      <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-900 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold">
                          Harga Nego / Seadanya
                        </span>
                        <span className="tabular-nums">
                          Patokan {formatRupiah(item.standardUnitPrice)} → Nego{' '}
                          {formatRupiah(item.unitPrice)} (HPP{' '}
                          {formatRupiah(item.internalUnitCost)})
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] p-3.5 space-y-1.5 text-xs tabular-nums">
            <div className="flex justify-between text-[#526B65]">
              <span>Pelanggan</span>
              <span className="font-bold text-[#1C342C]">
                {transaction.customer ? transaction.customer.name : 'Umum'}
              </span>
            </div>
            <div className="flex justify-between text-[#526B65]">
              <span>Subtotal</span>
              <span className="font-semibold text-[#1C342C]">
                {formatRupiah(transaction.subtotal)}
              </span>
            </div>
            {transaction.discountAmount > 0 && (
              <div className="flex justify-between text-[#526B65]">
                <span>Diskon ({transaction.discountLabel ?? 'Nota'})</span>
                <span className="font-semibold text-[#506F57]">
                  - {formatRupiah(transaction.discountAmount)}
                </span>
              </div>
            )}
            <div className="pt-1.5 border-t border-[#DFE5DC] flex justify-between text-sm font-extrabold text-[#1C342C]">
              <span>Total Transaksi</span>
              <span>{formatRupiah(transaction.total)}</span>
            </div>
            {transaction.remainingDebt > 0 && (
              <div className="flex justify-between text-amber-800 font-bold">
                <span>Sisa Piutang Tempo</span>
                <span>{formatRupiah(transaction.remainingDebt)}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
