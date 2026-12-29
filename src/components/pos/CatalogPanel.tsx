import { useMemo, useState, type FormEvent } from 'react';
import { Package, Plus } from 'lucide-react';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import { CatalogFilterBar } from '@/src/components/pos/CatalogFilterBar';
import { CatalogProductCard } from '@/src/components/pos/CatalogProductCard';
import { CustomNominalNumpad } from '@/src/components/pos/CustomNominalNumpad';
import { useCatalog } from '@/src/context/CatalogContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { BranchId } from '@/src/types/auth';
import type {
  Product,
  ProductCategory,
  ProductUnit,
  ProductVariantRow,
} from '@/src/types/pos';
import { findProductAndUnitByBarcode } from '@/src/utils/posHelpers';

export type SideFilterMode = 'all' | 'custom' | ProductCategory;

interface CatalogPanelProps {
  activeBranchId: BranchId;
  isOnline: boolean;
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onBarcodeUnitScan: (
    product: Product,
    unit: ProductUnit,
    variant?: ProductVariantRow
  ) => void;
  onAddCustomItem: (description: string, amount: number) => void;
}

export function CatalogPanel({
  activeBranchId,
  isOnline,
  products,
  onSelectProduct,
  onBarcodeUnitScan,
  onAddCustomItem,
}: CatalogPanelProps) {
  const { categories } = useCatalog();
  const { showToast } = useUiFeedback();
  const [searchQuery, setSearchQuery] = useState('');
  const [sideFilter, setSideFilter] = useState<SideFilterMode>('all');

  const activeSideFilter: SideFilterMode =
    sideFilter === 'all' ||
    sideFilter === 'custom' ||
    categories.includes(sideFilter)
      ? sideFilter
      : 'all';

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const prod of products) {
      counts[prod.category] = (counts[prod.category] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  const categoryOptions = useMemo(
    () => [
      {
        value: 'all' as SideFilterMode,
        label: `Semua Kategori (${products.length})`,
      },
      ...categories.map((category) => ({
        value: category as SideFilterMode,
        label: `${category} (${categoryCounts[category] ?? 0})`,
      })),
      {
        value: 'custom' as SideFilterMode,
        label: 'Item Custom (Nominal Bebas)',
      },
    ],
    [categories, categoryCounts, products.length]
  );

  // Custom Numpad State (FR-POS-07)
  const [customAmountStr, setCustomAmountStr] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [customError, setCustomError] = useState('');

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = searchQuery.trim();
    if (!cleaned) return;

    const match = findProductAndUnitByBarcode(products, cleaned);
    if (match) {
      if (match.product.isBulk) {
        onSelectProduct(match.product);
      } else {
        onBarcodeUnitScan(match.product, match.unit, match.variant);
      }
      setSearchQuery('');
    }
  };

  const handleSelectSideFilter = (mode: SideFilterMode) => {
    setSideFilter(mode);
  };

  const filteredProducts = products.filter((product) => {
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchesUnitBarcode = product.units.some((u) =>
        u.barcode.toLowerCase().includes(q)
      );
      const matchesVariant = (product.variants ?? []).some(
        (v) =>
          v.variantName.toLowerCase().includes(q) ||
          v.barcode.toLowerCase().includes(q)
      );
      const matchesText =
        product.name.toLowerCase().includes(q) ||
        (product.brand ?? '').toLowerCase().includes(q) ||
        product.barcode.toLowerCase().includes(q) ||
        matchesUnitBarcode ||
        matchesVariant ||
        product.category.toLowerCase().includes(q);
      if (!matchesText) return false;
    }

    if (activeSideFilter !== 'all' && activeSideFilter !== 'custom') {
      if (product.category !== activeSideFilter) return false;
    }

    return true;
  });

  const handleNumpadPress = (key: string) => {
    setCustomError('');
    if (key === 'C') {
      setCustomAmountStr('');
      return;
    }
    if (key === 'BACK') {
      setCustomAmountStr((prev) => prev.slice(0, -1));
      return;
    }
    setCustomAmountStr((prev) => {
      if (prev.length >= 9) return prev;
      if (prev === '' && (key === '0' || key === '00')) return '';
      return prev + key;
    });
  };

  const handleCustomSubmit = () => {
    const amount = Number(customAmountStr || '0');
    if (amount <= 0) {
      const msg = 'Masukkan nominal harga lebih dari Rp 0.';
      setCustomError(msg);
      showToast('error', msg);
      return;
    }
    if (!customNote.trim()) {
      const msg = 'Keterangan wajib diisi untuk item Custom.';
      setCustomError(msg);
      showToast('error', msg);
      return;
    }

    onAddCustomItem(customNote.trim(), amount);
    setCustomAmountStr('');
    setCustomNote('');
    setCustomError('');
  };

  const parsedCustomAmount = Number(customAmountStr || '0');

  return (
    <section className="relative flex-1 flex flex-col min-h-0 min-w-0 bg-[#F6F5F0]">
      {/* Search Bar + Category Combo Box */}
      <div className="px-3 sm:px-4 pt-1 pb-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
        <div className="flex-1 min-w-0">
          <CatalogFilterBar
            searchQuery={searchQuery}
            onSearchChange={(value) => {
              setSearchQuery(value);
              if (sideFilter === 'custom') setSideFilter('all');
            }}
            onSearchSubmit={handleSearchSubmit}
            onClearSearch={() => setSearchQuery('')}
          />
        </div>

        <SelectDropdown<SideFilterMode>
          value={activeSideFilter}
          onChange={handleSelectSideFilter}
          ariaLabel="Filter kategori produk POS"
          placeholder="Pilih Kategori"
          variant="pill"
          size="md"
          align="right"
          searchable
          searchPlaceholder="Cari kategori..."
          options={categoryOptions}
          className="w-full sm:w-[220px] md:w-[240px] shrink-0"
          menuClassName="w-full sm:w-[260px]"
        />
      </div>

      {/* Main Catalog Grid / Custom Numpad */}
      <div
        className={`flex-1 min-w-0 px-3 sm:px-4 ${
          sideFilter === 'custom'
            ? 'overflow-y-auto py-2 flex items-start md:items-center justify-center'
            : 'overflow-y-auto pb-16'
        }`}
      >
        {sideFilter === 'custom' ? (
          <CustomNominalNumpad
            parsedAmount={parsedCustomAmount}
            customNote={customNote}
            customError={customError}
            onNoteChange={(value) => {
              setCustomNote(value);
              if (customError) setCustomError('');
            }}
            onNumpadPress={handleNumpadPress}
            onSubmit={handleCustomSubmit}
          />
        ) : filteredProducts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-12">
            <div className="w-12 h-12 rounded-2xl bg-[#EFEFE8] border border-[#DFE5DC] text-[#6F866C] flex items-center justify-center mb-3">
              <Package className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-[#1C342C]">
              Produk tidak ditemukan
            </p>
            <p className="mt-1 text-xs text-[#6F866C]">
              Coba ubah kata kunci pencarian atau pilih kategori lain.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(168px,196px))] gap-2.5 sm:gap-3">
            {filteredProducts.map((product) => (
              <CatalogProductCard
                key={product.id}
                product={product}
                activeBranchId={activeBranchId}
                isOnline={isOnline}
                onSelect={onSelectProduct}
              />
            ))}
          </div>
        )}
      </div>

      {/* Floating Quick Action Pill */}
      {activeSideFilter !== 'custom' && (
        <button
          type="button"
          onClick={() => handleSelectSideFilter('custom')}
          className="absolute left-3 sm:left-4 bottom-3 sm:bottom-4 h-9 sm:h-10 pl-3.5 sm:pl-4 pr-2.5 sm:pr-3 rounded-full bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-2 shadow-[0_10px_24px_-6px_rgba(28,52,44,0.45)] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
        >
          <span>Input Custom</span>
          <span className="w-5 h-5 rounded-full bg-[#FCFBF8] text-[#1C342C] flex items-center justify-center">
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </button>
      )}
    </section>
  );
}
