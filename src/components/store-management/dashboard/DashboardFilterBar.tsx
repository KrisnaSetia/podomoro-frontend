import {
  DateRangeFilterBar,
  type DatePresetId,
} from '@/src/components/DateRangeFilterBar';
import type { BranchId } from '@/src/types/auth';

export type DashboardBranchFilter = 'ALL' | BranchId;

interface DashboardFilterBarProps {
  branchFilter: DashboardBranchFilter;
  dateRange: {
    preset: DatePresetId;
    startDate: string;
    endDate: string;
  };
  onBranchFilterChange: (branch: DashboardBranchFilter) => void;
  onDateRangeChange: (next: {
    preset: DatePresetId;
    startDate: string;
    endDate: string;
  }) => void;
}

export function DashboardFilterBar({
  branchFilter,
  dateRange,
  onBranchFilterChange,
  onDateRangeChange,
}: DashboardFilterBarProps) {
  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            Dashboard Analitik 3 Cabang
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            Ringkasan omzet, laba bersih, dan perbandingan performa cabang secara langsung
          </p>
        </div>

        {/* Branch Filter */}
        <div className="grid w-full grid-cols-2 items-center gap-1 p-1 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] min-[400px]:inline-flex min-[400px]:w-auto">
          {(
            [
              { id: 'ALL', label: 'Semua Cabang' },
              { id: 'C1', label: 'Cabang 1' },
              { id: 'C2', label: 'Cabang 2' },
              { id: 'C3', label: 'Cabang 3' },
            ] as { id: DashboardBranchFilter; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={branchFilter === opt.id}
              onClick={() => onBranchFilterChange(opt.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                branchFilter === opt.id
                  ? 'bg-[#1C342C] text-[#FCFBF8]'
                  : 'text-[#435B4D] hover:text-[#1C342C]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Moka-Style Calendar Date Range Filter */}
      <DateRangeFilterBar
        preset={dateRange.preset}
        startDate={dateRange.startDate}
        endDate={dateRange.endDate}
        onChange={onDateRangeChange}
      />
    </div>
  );
}
