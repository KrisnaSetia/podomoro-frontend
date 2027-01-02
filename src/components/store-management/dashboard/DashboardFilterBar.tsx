import {
  DateRangeFilterBar,
  type DatePresetId,
} from "@/src/components/DateRangeFilterBar";
import { BranchFilterDropdown } from "@/src/components/store-management/BranchFilterDropdown";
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

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
        <div className="min-w-0">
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

        {/* Branch Filter Combo Box */}
        <BranchFilterDropdown
          value={branchFilter}
          onChange={onBranchFilterChange}
        />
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
