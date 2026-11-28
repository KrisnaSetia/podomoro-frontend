import type { FormEvent } from 'react';
import { Search, Sparkles, X } from 'lucide-react';
import type { Customer } from '@/src/types/pos';

export type RecommendationChip =
  | 'best_seller'
  | 'recently_sold'
  | 'customer_frequent'
  | null;

interface CatalogFilterBarProps {
  searchQuery: string;
  activeChip: RecommendationChip;
  selectedCustomer: Customer | null;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
  onClearSearch: () => void;
  onToggleChip: (chip: Exclude<RecommendationChip, null>) => void;
}

export function CatalogFilterBar({
  searchQuery,
  activeChip,
  selectedCustomer,
  onSearchChange,
  onSearchSubmit,
  onClearSearch,
  onToggleChip,
}: CatalogFilterBarProps) {
  return (
    <div className="p-4 pb-3 bg-[#FCFBF8] border-b border-[#DFE5DC] space-y-3 shrink-0">
      <form onSubmit={onSearchSubmit} className="relative">
        <Search
          className="w-5 h-5 text-[#6F866C] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari produk atau scan barcode..."
          className="w-full min-h-[48px] pl-12 pr-11 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-[#1C342C] placeholder:text-[#6F866C]/75 text-base focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57] transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={onClearSearch}
            aria-label="Hapus pencarian"
            className="w-9 h-9 rounded-lg text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onToggleChip('best_seller')}
          className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            activeChip === 'best_seller'
              ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
              : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Barang Terlaris Cabang</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleChip('recently_sold')}
          className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            activeChip === 'recently_sold'
              ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
              : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]'
          }`}
        >
          <span>Baru Dijual</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleChip('customer_frequent')}
          className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            activeChip === 'customer_frequent'
              ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
              : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]'
          }`}
        >
          <span>
            Sering Dibeli Pelanggan
            {selectedCustomer ? ` (${selectedCustomer.name})` : ''}
          </span>
        </button>
      </div>
    </div>
  );
}
