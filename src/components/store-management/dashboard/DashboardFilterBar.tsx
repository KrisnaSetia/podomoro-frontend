import {
  DateRangeFilterBar,
  type DatePresetId,
} from "@/src/components/DateRangeFilterBar";
import { useSettings } from "@/src/context/SettingsContext";
import type { BranchId } from "@/src/types/auth";

export type DashboardBranchFilter = "ALL" | BranchId;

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
  const { activeBranches, storeProfile } = useSettings();
  const isSingleBranch = activeBranches.length <= 1;

  const filterOptions: { id: DashboardBranchFilter; label: string }[] =
    isSingleBranch
      ? activeBranches.map((b) => ({ id: b.id, label: b.name }))
      : [
          { id: "ALL", label: "Semua Cabang" },
          ...activeBranches.map((b) => ({
            id: b.id,
            label: b.name,
          })),
        ];

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            {storeProfile.storeName
              ? `Dashboard Penjualan ${storeProfile.storeName}`
              : "Dashboard Penjualan"}
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            {isSingleBranch
              ? `Ringkasan omzet, laba bersih, dan tren performa ${activeBranches[0]?.name ?? "toko"}`
              : "Ringkasan omzet, laba bersih, dan perbandingan performa cabang secara langsung"}
          </p>
        </div>

        {/* Branch Filter */}
        {isSingleBranch ? (
          activeBranches[0] && (
            <span className="min-h-[38px] px-3.5 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-xs font-bold inline-flex items-center">
              {activeBranches[0].code} · {activeBranches[0].name}
            </span>
          )
        ) : (
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC]">
            {filterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={branchFilter === opt.id}
                onClick={() => onBranchFilterChange(opt.id)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  branchFilter === opt.id
                    ? "bg-[#1C342C] text-[#FCFBF8]"
                    : "text-[#435B4D] hover:text-[#1C342C]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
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
