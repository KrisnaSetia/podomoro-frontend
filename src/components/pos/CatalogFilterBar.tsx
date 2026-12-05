import type { FormEvent } from 'react';
import { Search, X } from 'lucide-react';

interface CatalogFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
  onClearSearch: () => void;
}

export function CatalogFilterBar({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onClearSearch,
}: CatalogFilterBarProps) {
  return (
    <div className="px-3 sm:px-4 pb-3 shrink-0">
      <form onSubmit={onSearchSubmit} className="relative">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari produk atau scan barcode..."
          className="w-full h-10 sm:h-11 pl-4 sm:pl-5 pr-11 rounded-full border border-[#DFE5DC] bg-[#FCFBF8] text-[#1C342C] placeholder:text-[#6F866C]/75 text-xs sm:text-sm shadow-[0_2px_10px_-6px_rgba(28,52,44,0.08)] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57] transition-colors"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={onClearSearch}
            aria-label="Hapus pencarian"
            className="w-8 h-8 rounded-full text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <Search
            className="w-4 h-4 text-[#526B65] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        )}
      </form>
    </div>
  );
}
