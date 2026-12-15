import type { EnrichedCustomer } from '@/src/components/store-management/customers/CustomerDirectoryTable';
import { useSettings } from '@/src/context/SettingsContext';
import { formatRupiah } from '@/src/utils/posHelpers';

interface TopSpenderListProps {
  customers: EnrichedCustomer[];
  maxSpend: number;
}

export function TopSpenderList({ customers, maxSpend }: TopSpenderListProps) {
  const { getBranchInfo } = useSettings();

  return (
    <div className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-6 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] space-y-4">
      <div>
        <h2 className="text-base font-bold text-[#1C342C]">
          Peringkat Top Spender Bulanan
        </h2>
        <p className="text-xs text-[#6F866C]">
          Akumulasi belanja bulanan + transaksi POS terbaru
        </p>
      </div>

      <div className="space-y-4">
        {customers.map((cust, index) => {
          const pct =
            cust.totalSpend <= 0 || maxSpend <= 0
              ? 0
              : Math.min(
                  100,
                  Math.max(4, Math.round((cust.totalSpend / maxSpend) * 100))
                );

          return (
            <div key={cust.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 ${
                      index === 0
                        ? 'bg-[#1C342C] text-[#FCFBF8]'
                        : 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]'
                    }`}
                  >
                    #{index + 1}
                  </span>
                  <span className="text-sm font-bold text-[#1C342C] truncate">
                    {cust.name}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#EFEFE8] text-[11px] font-bold text-[#435B4D] shrink-0">
                    {getBranchInfo(cust.originBranchId).shortCode}
                  </span>
                </div>
                <span className="text-sm font-extrabold text-[#506F57] tabular-nums shrink-0">
                  {formatRupiah(cust.totalSpend)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#EFEFE8] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#506F57] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}

        {customers.length === 0 && (
          <p className="py-8 text-center text-sm text-[#6F866C]">
            Tidak ada data pelanggan yang cocok dengan pencarian Anda.
          </p>
        )}
      </div>
    </div>
  );
}
