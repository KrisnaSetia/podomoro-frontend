import {
  Calculator,
  CupSoda,
  Flame,
  LayoutGrid,
  Package,
  Scale,
  ShoppingBasket,
  Soup,
  type LucideIcon,
} from 'lucide-react';
import type { ProductCategory } from '@/src/types/pos';

export type SideFilterMode = 'all' | 'custom' | ProductCategory;

interface CatalogCategorySidebarProps {
  categories: ProductCategory[];
  activeSideFilter: SideFilterMode;
  totalProductCount: number;
  categoryCounts: Record<string, number>;
  onSelectFilter: (mode: SideFilterMode) => void;
}

function getCategoryIcon(category: string): LucideIcon {
  const lower = category.toLowerCase();
  if (lower.includes('sembako')) return ShoppingBasket;
  if (lower.includes('rokok')) return Flame;
  if (lower.includes('minuman')) return CupSoda;
  if (lower.includes('bumbu')) return Soup;
  if (lower.includes('curah')) return Scale;
  return Package;
}

export function CatalogCategorySidebar({
  categories,
  activeSideFilter,
  totalProductCount,
  categoryCounts,
  onSelectFilter,
}: CatalogCategorySidebarProps) {
  return (
    <div className="shrink-0">
      {/* Padding lives INSIDE the scroll container so active borders & shadows never clip at edges */}
      <div className="flex items-stretch gap-2 sm:gap-2.5 overflow-x-auto px-3 sm:px-4 pt-1.5 pb-3">
        {/* Semua Produk */}
        <button
          type="button"
          onClick={() => onSelectFilter('all')}
          className={`min-w-[104px] sm:min-w-[120px] rounded-2xl p-2.5 sm:p-3 text-left flex flex-col justify-between gap-2 sm:gap-2.5 shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#506F57] ${
            activeSideFilter === 'all'
              ? 'bg-[#FCFBF8] border border-[#506F57] ring-1 ring-inset ring-[#506F57] shadow-[0_6px_14px_-8px_rgba(28,52,44,0.2)]'
              : 'bg-[#FCFBF8] border border-[#DFE5DC] hover:border-[#A9CD9E]'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center ${
              activeSideFilter === 'all'
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'bg-[#F6F5F0] text-[#506F57]'
            }`}
          >
            <LayoutGrid className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#1C342C] leading-tight whitespace-nowrap">
              Semua Menu
            </p>
            <p className="text-[11px] font-medium text-[#6F866C] mt-0.5 tabular-nums">
              {totalProductCount} Item
            </p>
          </div>
        </button>

        {/* Kategori Produk Dinamis */}
        {categories.map((category) => {
          const Icon = getCategoryIcon(category);
          const isActive = activeSideFilter === category;
          const count = categoryCounts[category] ?? 0;

          return (
            <button
              key={category}
              type="button"
              onClick={() => onSelectFilter(category)}
              className={`min-w-[104px] sm:min-w-[120px] max-w-[155px] rounded-2xl p-2.5 sm:p-3 text-left flex flex-col justify-between gap-2 sm:gap-2.5 shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#506F57] ${
                isActive
                  ? 'bg-[#FCFBF8] border border-[#506F57] ring-1 ring-inset ring-[#506F57] shadow-[0_6px_14px_-8px_rgba(28,52,44,0.2)]'
                  : 'bg-[#FCFBF8] border border-[#DFE5DC] hover:border-[#A9CD9E]'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  isActive
                    ? 'bg-[#1C342C] text-[#FCFBF8]'
                    : 'bg-[#F6F5F0] text-[#506F57]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#1C342C] leading-tight truncate">
                  {category}
                </p>
                <p className="text-[11px] font-medium text-[#6F866C] mt-0.5 tabular-nums">
                  {count} Item
                </p>
              </div>
            </button>
          );
        })}

        {/* Item Custom Nominal */}
        <button
          type="button"
          onClick={() => onSelectFilter('custom')}
          className={`min-w-[104px] sm:min-w-[120px] rounded-2xl p-2.5 sm:p-3 text-left flex flex-col justify-between gap-2 sm:gap-2.5 shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#506F57] ${
            activeSideFilter === 'custom'
              ? 'bg-[#EAF3E7] border border-[#506F57] ring-1 ring-inset ring-[#506F57] shadow-[0_6px_14px_-8px_rgba(28,52,44,0.2)]'
              : 'bg-[#FCFBF8] border border-[#DFE5DC] hover:border-[#A9CD9E]'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center ${
              activeSideFilter === 'custom'
                ? 'bg-[#506F57] text-[#FCFBF8]'
                : 'bg-[#EAF3E7] text-[#506F57]'
            }`}
          >
            <Calculator className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#1C342C] leading-tight whitespace-nowrap">
              Item Custom
            </p>
            <p className="text-[11px] font-medium text-[#506F57] mt-0.5">
              Nominal Bebas
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}
