import type { Transaction } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

interface StoreTransactionTableProps {
  transactions: Transaction[];
  selectedTransactionId: string | undefined;
  getStatusBadge: (trx: Transaction) => { label: string; cls: string };
  onSelectTransaction: (transactionId: string) => void;
}

export function StoreTransactionTable({
  transactions,
  selectedTransactionId,
  getStatusBadge,
  onSelectTransaction,
}: StoreTransactionTableProps) {
  return (
    <div className="xl:col-span-7 bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)]">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F6F5F0] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
              <th className="py-3 px-4">Cabang</th>
              <th className="py-3 px-4">Nota &amp; Waktu</th>
              <th className="py-3 px-4">Kasir &amp; Pelanggan</th>
              <th className="py-3 px-4 text-right">Total</th>
              <th className="py-3 px-4 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFE9] text-sm">
            {transactions.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-10 text-center text-sm text-[#6F866C]"
                >
                  Tidak ada transaksi ditemukan.
                </td>
              </tr>
            ) : (
              transactions.map((trx) => {
                const isSelected = selectedTransactionId === trx.id;
                const badge = getStatusBadge(trx);
                const hasNego = trx.items.some((i) => i.isNegotiated);

                return (
                  <tr
                    key={trx.id}
                    onClick={() => onSelectTransaction(trx.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#EAF3E7]/85'
                        : 'hover:bg-[#F6F5F0]/75'
                    }`}
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#1C342C] text-[#FCFBF8] text-xs font-extrabold">
                        {trx.branchId}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1C342C] tabular-nums">
                        {trx.receiptNumber}
                      </p>
                      <p className="text-xs text-[#6F866C]">{trx.createdAt}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1C342C]">
                        {trx.customer ? trx.customer.name : 'Pelanggan Umum'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="text-xs text-[#526B65]">
                          Kasir: {trx.cashierName}
                          {trx.loggedInCashierName &&
                          trx.loggedInCashierName !== trx.cashierName
                            ? ` (Login: ${trx.loggedInCashierName})`
                            : ''}
                        </span>
                        {hasNego && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                            Harga Nego
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-[#1C342C] tabular-nums whitespace-nowrap">
                      {formatRupiah(trx.total)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
