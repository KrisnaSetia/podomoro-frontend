import { BarChart3 } from 'lucide-react';
import type { BranchInfo } from '@/src/types/auth';
import { formatRupiah } from '@/src/utils/posHelpers';

export interface BranchComparisonRow {
  branch: BranchInfo;
  trxCount: number;
  omzet: number;
  profit: number;
  custom: number;
}

interface BranchComparisonCardProps {
  rows: BranchComparisonRow[];
  maxOmzet: number;
}

export function BranchComparisonCard({
  rows,
  maxOmzet,
}: BranchComparisonCardProps) {
  return (
    <section className="xl:col-span-7 bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-5 shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)]">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-bold text-[#1C342C] inline-flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#506F57]" />
            <span>Perbandingan Performa 3 Cabang</span>
          </h2>
          <p className="text-xs text-[#6F866C] mt-0.5">
            Perbandingan omzet kotor dan laba bersih antar cabang
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold text-[#526B65]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#506F57]" />
            Omzet
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#A9CD9E]" />
            Laba Bersih
          </span>
        </div>
      </div>

      <div className="space-y-5">
        {rows.map((row) => {
          const omzetPct = Math.max(
            4,
            Math.round((row.omzet / maxOmzet) * 100)
          );
          const profitPct = Math.max(
            2,
            Math.round((row.profit / maxOmzet) * 100)
          );

          return (
            <div key={row.branch.id} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-md bg-[#1C342C] text-[#FCFBF8] text-[11px] font-bold shrink-0">
                    {row.branch.shortCode}
                  </span>
                  <span className="text-sm font-bold text-[#1C342C] truncate">
                    {row.branch.name}
                  </span>
                  <span className="text-xs text-[#6F866C] shrink-0">
                    ({row.trxCount} nota)
                  </span>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <span className="text-sm font-extrabold text-[#1C342C]">
                    {formatRupiah(row.omzet)}
                  </span>
                  <span className="ml-2 text-xs font-semibold text-[#506F57]">
                    Laba {formatRupiah(row.profit)}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="h-3 w-full rounded-full bg-[#EFEFE8] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#506F57] transition-all duration-300"
                    style={{ width: `${row.omzet > 0 ? omzetPct : 0}%` }}
                  />
                </div>
                <div className="h-2 w-full rounded-full bg-[#EFEFE8] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#A9CD9E] transition-all duration-300"
                    style={{ width: `${row.profit > 0 ? profitPct : 0}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
