import { Search, X } from "lucide-react";
import {
  DateRangeFilterBar,
  type DatePresetId,
} from "@/src/components/DateRangeFilterBar";
import { useSettings } from "@/src/context/SettingsContext";
import type { BranchId } from "@/src/types/auth";

export type TransactionsBranchFilter = "ALL" | BranchId;

interface StoreTransactionFilterBarProps {
  branchFilter: TransactionsBranchFilter;
  searchQuery: string;
  dateRange: {
    preset: DatePresetId;
    startDate: string;
    endDate: string;
  };
  onBranchFilterChange: (branch: TransactionsBranchFilter) => void;
  onSearchQueryChange: (query: string) => void;
  onDateRangeChange: (next: {
    preset: DatePresetId;
    startDate: string;
    endDate: string;
  }) => void;
}

export function StoreTransactionFilterBar({
  branchFilter,
  searchQuery,
  dateRange,
  onBranchFilterChange,
  onSearchQueryChange,
  onDateRangeChange,
}: StoreTransactionFilterBarProps) {
  const { activeBranches, storeProfile } = useSettings();
  const isSingleBranch = activeBranches.length <= 1;

  const filterOptions: { id: TransactionsBranchFilter; label: string }[] = [
    { id: "ALL", label: "Semua" },
    ...activeBranches.map((b) => ({
      id: b.id,
      label: b.name,
    })),
  ];

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            {storeProfile.storeName
              ? `Riwayat Transaksi ${storeProfile.storeName}`
              : "Riwayat Transaksi"}
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            Pantau seluruh nota penjualan dan pengawasan harga
          </p>
        </div>

        {!isSingleBranch && (
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] self-start sm:self-auto shrink-0">
            {filterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onBranchFilterChange(opt.id)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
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

      {/* Filter Waktu (Kiri) + Search Bar (Kanan) */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <DateRangeFilterBar
          preset={dateRange.preset}
          startDate={dateRange.startDate}
          endDate={dateRange.endDate}
          onChange={onDateRangeChange}
        />

        <div className="relative w-full lg:w-72 xl:w-80 lg:shrink-0">
          <Search className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Cari nota, kasir, pelanggan, barang..."
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchQueryChange("")}
              aria-label="Hapus pencarian transaksi"
              className="w-8 h-8 rounded-lg text-[#526B65] hover:bg-[#EFEFE8] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
