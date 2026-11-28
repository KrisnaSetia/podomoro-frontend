import { useState, type FormEvent } from 'react';
import { Package } from 'lucide-react';
import {
  CatalogCategorySidebar,
  type SideFilterMode,
} from '@/src/components/pos/CatalogCategorySidebar';
import {
  CatalogFilterBar,
  type RecommendationChip,
} from '@/src/components/pos/CatalogFilterBar';
import { CatalogProductCard } from '@/src/components/pos/CatalogProductCard';
import { CustomNominalNumpad } from '@/src/components/pos/CustomNominalNumpad';
import { useStore } from '@/src/context/StoreContext';
import type { BranchId } from '@/src/types/auth';
import type {
  Customer,
  Product,
  ProductUnit,
  ProductVariantRow,
} from '@/src/types/pos';
import { findProductAndUnitByBarcode } from '@/src/utils/posHelpers';

interface CatalogPanelProps {
  activeBranchId: BranchId;
  isOnline: boolean;
  products: Product[];
  selectedCustomer: Customer | null;
  recentlySoldProductIds: string[];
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
  selectedCustomer,
  recentlySoldProductIds,
  onSelectProduct,
  onBarcodeUnitScan,
  onAddCustomItem,
}: CatalogPanelProps) {
  const { categories, showToast } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeChip, setActiveChip] = useState<RecommendationChip>(null);
  const [sideFilter, setSideFilter] = useState<SideFilterMode>('all');

  const activeSideFilter: SideFilterMode =
    sideFilter === 'all' ||
    sideFilter === 'custom' ||
    categories.includes(sideFilter)
      ? sideFilter
      : 'all';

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

  const handleToggleChip = (chip: Exclude<RecommendationChip, null>) => {
    if (sideFilter === 'custom') {
      setSideFilter('all');
    }
    setActiveChip((prev) => (prev === chip ? null : chip));
  };

  const handleSelectSideFilter = (mode: SideFilterMode) => {
    setSideFilter(mode);
    if (mode !== 'all') {
      setActiveChip(null);
    }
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

    if (activeChip === 'best_seller') {
      return Boolean(product.isBestSeller);
    }

    if (activeChip === 'recently_sold') {
      if (recentlySoldProductIds.length === 0) return true;
      return recentlySoldProductIds.includes(product.id);
    }

    if (activeChip === 'customer_frequent') {
      if (selectedCustomer && selectedCustomer.frequentProductIds.length > 0) {
        return selectedCustomer.frequentProductIds.includes(product.id);
      }
      return (product.soldCount ?? 0) >= 150;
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
    <section className="flex-1 h-full flex flex-col min-w-0 bg-[#F6F5F0]">
      <CatalogFilterBar
        searchQuery={searchQuery}
        activeChip={activeChip}
        selectedCustomer={selectedCustomer}
        onSearchChange={(value) => {
          setSearchQuery(value);
          if (sideFilter === 'custom') setSideFilter('all');
        }}
        onSearchSubmit={handleSearchSubmit}
        onClearSearch={() => setSearchQuery('')}
        onToggleChip={handleToggleChip}
      />

      {/* Main Content Area + Outer Right Filter Column */}
      <div className="flex-1 flex min-h-0">
        <div
          className={`flex-1 min-w-0 p-4 ${
            sideFilter === 'custom'
              ? 'overflow-hidden flex items-center justify-center'
              : 'overflow-y-auto'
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
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3">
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

        <CatalogCategorySidebar
          categories={categories}
          activeSideFilter={activeSideFilter}
          onSelectFilter={handleSelectSideFilter}
        />
      </div>
    </section>
  );
}
