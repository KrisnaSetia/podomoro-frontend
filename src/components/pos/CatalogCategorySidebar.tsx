import { Calculator, Grid2X2 } from 'lucide-react';
import type { ProductCategory } from '@/src/types/pos';

export type SideFilterMode = 'all' | 'custom' | ProductCategory;

interface CatalogCategorySidebarProps {
  categories: ProductCategory[];
  activeSideFilter: SideFilterMode;
  onSelectFilter: (mode: SideFilterMode) => void;
}

export function CatalogCategorySidebar({
  categories,
  activeSideFilter,
  onSelectFilter,
}: CatalogCategorySidebarProps) {
  return (
    <div className="w-[168px] shrink-0 bg-[#FCFBF8] border-l border-[#DFE5DC] p-2.5 flex flex-col gap-2 overflow-y-auto">
      <button
        type="button"
        onClick={() => onSelectFilter('all')}
        className={`min-h-[44px] px-3 rounded-xl text-left text-[13px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
          activeSideFilter === 'all'
            ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
            : 'bg-[#F6F5F0] text-[#435B4D] border border-[#DFE5DC] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]'
        }`}
      >
        <Grid2X2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Semua Produk</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectFilter('custom')}
        className={`min-h-[44px] px-3 rounded-xl text-left text-[13px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
          activeSideFilter === 'custom'
            ? 'bg-[#506F57] text-[#FCFBF8] shadow-sm'
            : 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E] hover:bg-[#DCECD7]'
        }`}
      >
        <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Custom</span>
      </button>

      <div className="my-1.5 border-t border-[#DFE5DC]" />

      <p className="px-1 text-xs font-bold text-[#6F866C]">Kategori</p>

      <div className="flex flex-col gap-1.5">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => onSelectFilter(category)}
            className={`min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
              activeSideFilter === category
                ? 'bg-[#506F57] text-[#FCFBF8] shadow-sm'
                : 'bg-[#F6F5F0] text-[#435B4D] border border-[#DFE5DC] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]'
            }`}
          >
            {category}
          </button>
        ))}
      </div>
    </div>
  );
}
