import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import type { ProductCategory } from '@/src/types/pos';

export type ProductStatusFilter = 'active' | 'inactive' | 'pending_cost';

const STATUS_FILTER_OPTIONS: {
  id: ProductStatusFilter;
  label: string;
  dotClass: string;
  chipClass: string;
}[] = [
  {
    id: 'active',
    label: 'Aktif',
    dotClass: 'bg-[#506F57]',
    chipClass: 'bg-[#EAF3E7] border-[#A9CD9E] text-[#1C342C]',
  },
  {
    id: 'inactive',
    label: 'Non Aktif',
    dotClass: 'bg-red-600',
    chipClass: 'bg-red-50 border-red-200 text-red-700',
  },
  {
    id: 'pending_cost',
    label: 'Modal Belum Diatur',
    dotClass: 'bg-amber-500',
    chipClass: 'bg-amber-50 border-amber-300 text-amber-900',
  },
];

interface ProductFilterBarProps {
  search: string;
  selectedCategories: ProductCategory[];
  selectedStatuses: ProductStatusFilter[];
  categories: ProductCategory[];
  filteredProductCount: number;
  totalProductCount: number;
  onSearchChange: (value: string) => void;
  onToggleCategory: (category: ProductCategory) => void;
  onToggleStatus: (status: ProductStatusFilter) => void;
  onResetFilters: () => void;
}

export function ProductFilterBar({
  search,
  selectedCategories,
  selectedStatuses,
  categories,
  filteredProductCount,
  totalProductCount,
  onSearchChange,
  onToggleCategory,
  onToggleStatus,
  onResetFilters,
}: ProductFilterBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const activeFilterCount = selectedCategories.length + selectedStatuses.length;

  useEffect(() => {
    if (!isOpen) {
      setCategorySearch('');
      return;
    }

    const handleMouseDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const visibleCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((cat) => cat.toLowerCase().includes(q));
  }, [categories, categorySearch]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-3">
        {/* Search Box (dominan lebar) */}
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama barang, merek, kategori, atau barcode..."
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] placeholder:text-[#6F866C]/80 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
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

        {/* Multi-Select Filter Dropdown di Pojok Kanan */}
        <div ref={dropdownRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            className={`min-h-[44px] px-4 rounded-xl border text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              activeFilterCount > 0 || isOpen
                ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                : 'bg-[#FCFBF8] border-[#D4DDD1] text-[#1C342C] hover:bg-[#EAF3E7]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 min-w-[20px] rounded-full bg-[#EAF3E7] text-[#1C342C] text-[11px] font-extrabold leading-none text-center tabular-nums">
                {activeFilterCount}
              </span>
            )}
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isOpen && (
            <div
              role="dialog"
              aria-label="Filter Barang & Harga"
              className="absolute right-0 mt-2 w-[min(320px,calc(100vw-2rem))] z-30 rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] shadow-[0_18px_40px_-14px_rgba(28,52,44,0.28)] overflow-hidden"
            >
              {/* Popover Header */}
              <div className="px-4 py-3 bg-[#F6F5F0] border-b border-[#DFE5DC] flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#1C342C]">
                  Filter Katalog
                </span>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="text-xs font-bold text-red-700 hover:text-red-800 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="p-4 space-y-4">
                {/* Section 1: Status Barang */}
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
                    Status Barang
                  </p>
                  <div className="space-y-1">
                    {STATUS_FILTER_OPTIONS.map((opt) => {
                      const checked = selectedStatuses.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onToggleStatus(opt.id)}
                          aria-pressed={checked}
                          className={`w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#EAF3E7]/85 text-[#1C342C]'
                              : 'hover:bg-[#F6F5F0] text-[#435B4D]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                checked
                                  ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                                  : 'bg-[#FFFFFF] border-[#C9D3C5]'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                            </span>
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${opt.dotClass}`}
                            />
                            <span className="truncate">{opt.label}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section 2: Kategori */}
                <div className="space-y-2 pt-3 border-t border-[#ECEFE9]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
                    Kategori ({categories.length})
                  </p>

                  {categories.length > 5 && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#6F866C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={categorySearch}
                        onChange={(e) => setCategorySearch(e.target.value)}
                        placeholder="Cari kategori..."
                        className="w-full min-h-[36px] pl-8 pr-3 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-xs text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                      />
                    </div>
                  )}

                  <div className="max-h-52 overflow-y-auto space-y-1 pr-0.5">
                    {visibleCategories.length === 0 ? (
                      <p className="py-3 text-center text-xs text-[#6F866C]">
                        Kategori tidak ditemukan.
                      </p>
                    ) : (
                      visibleCategories.map((cat) => {
                        const checked = selectedCategories.includes(cat);
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => onToggleCategory(cat)}
                            aria-pressed={checked}
                            className={`w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                              checked
                                ? 'bg-[#EAF3E7]/85 text-[#1C342C]'
                                : 'hover:bg-[#F6F5F0] text-[#435B4D]'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                checked
                                  ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                                  : 'bg-[#FFFFFF] border-[#C9D3C5]'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                            </span>
                            <span className="truncate">{cat}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Popover Footer */}
              <div className="px-4 py-2.5 bg-[#F6F5F0] border-t border-[#DFE5DC] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#526B65] tabular-nums">
                  Menampilkan <strong>{filteredProductCount}</strong> dari{' '}
                  {totalProductCount} barang
                </span>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="min-h-[32px] px-3 rounded-lg bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold cursor-pointer transition-colors"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {selectedStatuses.map((statusId) => {
            const opt = STATUS_FILTER_OPTIONS.find((s) => s.id === statusId);
            if (!opt) return null;
            return (
              <button
                key={`status-${statusId}`}
                type="button"
                onClick={() => onToggleStatus(statusId)}
                className={`min-h-[30px] px-2.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-85 ${opt.chipClass}`}
              >
                <span>Status: {opt.label}</span>
                <X className="w-3 h-3" />
              </button>
            );
          })}

          {selectedCategories.map((cat) => (
            <button
              key={`cat-${cat}`}
              type="button"
              onClick={() => onToggleCategory(cat)}
              className="min-h-[30px] px-2.5 rounded-full border border-[#DFE5DC] bg-[#FCFBF8] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#EFEFE8] transition-colors"
            >
              <span>Kategori: {cat}</span>
              <X className="w-3 h-3 text-[#526B65]" />
            </button>
          ))}

          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[30px] px-2.5 rounded-full text-xs font-bold text-red-700 hover:bg-red-50 cursor-pointer transition-colors"
          >
            Reset Filter
          </button>
        </div>
      )}
    </div>
  );
}
