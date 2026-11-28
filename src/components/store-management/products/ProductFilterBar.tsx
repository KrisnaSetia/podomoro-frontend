import { Search, X } from 'lucide-react';
import type { ProductCategory } from '@/src/types/pos';

interface ProductFilterBarProps {
  search: string;
  categoryFilter: 'ALL' | ProductCategory;
  categories: ProductCategory[];
  totalProductCount: number;
  onSearchChange: (value: string) => void;
  onCategoryFilterChange: (category: 'ALL' | ProductCategory) => void;
}

export function ProductFilterBar({
  search,
  categoryFilter,
  categories,
  totalProductCount,
  onSearchChange,
  onCategoryFilterChange,
}: ProductFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative flex-1 min-w-[260px] max-w-md">
        <Search className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari nama barang, merek, kategori, atau barcode..."
          className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Hapus pencarian barang"
            className="w-8 h-8 rounded-lg text-[#526B65] hover:bg-[#EFEFE8] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onCategoryFilterChange('ALL')}
          className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold cursor-pointer ${
            categoryFilter === 'ALL'
              ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
              : 'bg-[#FCFBF8] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7]'
          }`}
        >
          Semua ({totalProductCount})
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => onCategoryFilterChange(cat)}
            className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold cursor-pointer ${
              categoryFilter === cat
                ? 'bg-[#506F57] border-[#506F57] text-[#FCFBF8]'
                : 'bg-[#FCFBF8] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>
    </div>
  );
}
