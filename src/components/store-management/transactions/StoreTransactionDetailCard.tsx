import type { Transaction } from '@/src/types/pos';
import {
  formatRupiah,
  formatUnitConversionDetail,
  formatWeightKg,
} from '@/src/utils/posHelpers';

interface StoreTransactionDetailCardProps {
  transaction: Transaction;
}

export function StoreTransactionDetailCard({
  transaction,
}: StoreTransactionDetailCardProps) {
  return (
    <div className="space-y-4">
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
                    <span className="font-bold">Harga Nego / Seadanya</span>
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
  );
}
