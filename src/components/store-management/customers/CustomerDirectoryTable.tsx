import type { Customer } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

export interface EnrichedCustomer extends Customer {
  trxCount: number;
  totalSpend: number;
  activeDebt: number;
}

interface CustomerDirectoryTableProps {
  customers: EnrichedCustomer[];
  getSegmentClass: (segment: string) => string;
  onToggleCustomer: (custId: string, custName: string, isActive: boolean) => void;
}

export function CustomerDirectoryTable({
  customers,
  getSegmentClass,
  onToggleCustomer,
}: CustomerDirectoryTableProps) {
  return (
    <div className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)]">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[#F6F5F0] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
              <th className="py-3 px-4">Cabang Asal</th>
              <th className="py-3 px-4">Pelanggan</th>
              <th className="py-3 px-4">Tipe &amp; Segmen</th>
              <th className="py-3 px-4 text-right">Limit / Sisa Limit</th>
              <th className="py-3 px-4 text-right">Total Belanja</th>
              <th className="py-3 px-4 text-right">Sisa Piutang</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFE9]">
            {customers.map((cust) => {
              const remainingLimit = Math.max(
                0,
                cust.creditLimit - cust.activeDebt
              );
              const isActive = cust.isActive !== false;
              return (
                <tr
                  key={cust.id}
                  className={`hover:bg-[#F6F5F0]/60 ${!isActive ? 'opacity-60' : ''}`}
                >
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="px-2.5 py-1 rounded-lg bg-[#1C342C] text-[#FCFBF8] text-xs font-extrabold">
                      {cust.originBranchId}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-[#1C342C]">{cust.name}</p>
                      {!isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-[#EFEFE8] border border-[#D4DDD1] text-[#526B65] text-[10px] font-bold">
                          Nonaktif
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#526B65] tabular-nums">
                      {cust.phone}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#435B4D]">
                        {cust.type}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getSegmentClass(
                          cust.segment
                        )}`}
                      >
                        {cust.segment}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                    <p className="text-xs font-bold text-[#1C342C]">
                      {formatRupiah(cust.creditLimit)}
                    </p>
                    <p className="text-[11px] text-[#506F57] font-semibold">
                      Sisa {formatRupiah(remainingLimit)}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-right font-extrabold text-[#1C342C] tabular-nums whitespace-nowrap">
                    {formatRupiah(cust.totalSpend)}
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                    {cust.activeDebt > 0 ? (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                        {formatRupiah(cust.activeDebt)}
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-[#506F57]">
                        Lunas
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        onToggleCustomer(cust.id, cust.name, isActive)
                      }
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#FCFBF8] border-red-200 text-red-700 hover:bg-red-50'
                          : 'bg-[#EAF3E7] border-[#A9CD9E] text-[#1C342C] hover:bg-[#DCECD7]'
                      }`}
                    >
                      {isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </td>
                </tr>
              );
            })}

            {customers.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="py-10 px-4 text-center text-sm text-[#6F866C]"
                >
                  Tidak ada pelanggan yang cocok dengan pencarian Anda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
