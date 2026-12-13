import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { FolderCog, Plus } from 'lucide-react';
import { CategoryManagerModal } from '@/src/components/modal/store-management/CategoryManagerModal';
import { ProductFormModal } from '@/src/components/modal/store-management/ProductFormModal';
import {
  ProductFilterBar,
  type ProductStatusFilter,
} from '@/src/components/store-management/products/ProductFilterBar';
import { ProductTable } from '@/src/components/store-management/products/ProductTable';
import { useCatalog } from '@/src/context/CatalogContext';
import { usePartners } from '@/src/context/PartnerContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { Product, ProductCategory } from '@/src/types/pos';

function getProductStatusFilterValue(prod: Product): ProductStatusFilter {
  if (prod.isActive === false) return 'inactive';
  if (prod.costStatus === 'pending') return 'pending_cost';
  return 'active';
}

export function MasterProductsPage() {
  const { products, categories, toggleProductActive } = useCatalog();
  const { suppliers, supplierCompanies } = usePartners();
  const { openConfirmDialog, showToast } = useUiFeedback();

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [selectedCategories, setSelectedCategories] = useState<
    ProductCategory[]
  >([]);
  const [selectedStatuses, setSelectedStatuses] = useState<
    ProductStatusFilter[]
  >([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [detailProductId, setDetailProductId] = useState<string | null>(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const detailProduct = useMemo(
    () =>
      detailProductId
        ? products.find((p) => p.id === detailProductId) ?? null
        : null,
    [products, detailProductId]
  );

  const filteredProducts = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return products.filter((prod) => {
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(prod.category)
      ) {
        return false;
      }
      if (
        selectedStatuses.length > 0 &&
        !selectedStatuses.includes(getProductStatusFilterValue(prod))
      ) {
        return false;
      }
      if (!q) return true;
      const matchesUnitBarcode = prod.units.some((u) =>
        u.barcode.toLowerCase().includes(q)
      );
      const matchesVariant = (prod.variants ?? []).some(
        (v) =>
          v.variantName.toLowerCase().includes(q) ||
          v.barcode.toLowerCase().includes(q)
      );
      return (
        prod.name.toLowerCase().includes(q) ||
        (prod.brand ?? '').toLowerCase().includes(q) ||
        prod.category.toLowerCase().includes(q) ||
        prod.barcode.toLowerCase().includes(q) ||
        matchesUnitBarcode ||
        matchesVariant
      );
    });
  }, [products, deferredSearch, selectedCategories, selectedStatuses]);

  const handleSearchChange = useCallback((next: string) => {
    setSearch(next);
    setDetailProductId(null);
  }, []);

  const handleToggleCategory = useCallback((category: ProductCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    );
    setDetailProductId(null);
  }, []);

  const handleToggleStatus = useCallback((status: ProductStatusFilter) => {
    setSelectedStatuses((prev) =>
      prev.includes(status)
        ? prev.filter((item) => item !== status)
        : [...prev, status]
    );
    setDetailProductId(null);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSelectedCategories([]);
    setSelectedStatuses([]);
    setDetailProductId(null);
  }, []);

  const handleOpenAddModal = useCallback(() => {
    setDetailProductId(null);
    setShowCategoryModal(false);
    setEditingProduct(null);
    setShowProductModal(true);
  }, []);

  const handleOpenEditModal = useCallback((prod: Product) => {
    setDetailProductId(null);
    setShowCategoryModal(false);
    setEditingProduct(prod);
    setShowProductModal(true);
  }, []);

  const handleOpenCategoryModal = useCallback(() => {
    setDetailProductId(null);
    setShowProductModal(false);
    setEditingProduct(null);
    setShowCategoryModal(true);
  }, []);

  const handleSelectProduct = useCallback((productId: string | null) => {
    if (productId !== null) {
      setShowProductModal(false);
      setEditingProduct(null);
      setShowCategoryModal(false);
    }
    setDetailProductId(productId);
  }, []);

  const handleRequestToggleActive = useCallback(
    (prod: Product) => {
      const currentlyActive = prod.isActive !== false;
      openConfirmDialog({
        title: currentlyActive
          ? 'Nonaktifkan Barang dari Katalog?'
          : 'Aktifkan Kembali Barang?',
        message: currentlyActive
          ? `"${prod.name}" akan disembunyikan dari layar Kasir / POS agar tidak bisa dijual sementara, namun riwayat stok & transaksi tetap aman.`
          : `"${prod.name}" akan diaktifkan kembali dan langsung muncul di katalog Kasir / POS 3 cabang.`,
        confirmLabel: currentlyActive ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan',
        cancelLabel: 'Batal',
        tone: currentlyActive ? 'danger' : 'primary',
        onConfirm: () => {
          toggleProductActive(prod.id);
          showToast(
            'success',
            currentlyActive
              ? `Barang "${prod.name}" telah dinonaktifkan dari kasir.`
              : `Barang "${prod.name}" berhasil diaktifkan kembali.`,
            currentlyActive ? 'Barang Dinonaktifkan' : 'Barang Diaktifkan'
          );
        },
      });
    },
    [openConfirmDialog, toggleProductActive, showToast]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            Manajemen Barang &amp; Harga
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            Daftar katalog ringkas 3 cabang — klik baris untuk melihat tangga
            satuan, barcode, HPP rahasia, dan stok per cabang di panel kanan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenCategoryModal}
            className="min-h-[44px] px-4 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <FolderCog className="w-4 h-4 text-[#506F57]" />
            <span>Kelola Kategori</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="min-h-[44px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Barang</span>
          </button>
        </div>
      </div>

      <ProductFilterBar
        search={search}
        selectedCategories={selectedCategories}
        selectedStatuses={selectedStatuses}
        categories={categories}
        filteredProductCount={filteredProducts.length}
        totalProductCount={products.length}
        onSearchChange={handleSearchChange}
        onToggleCategory={handleToggleCategory}
        onToggleStatus={handleToggleStatus}
        onResetFilters={handleResetFilters}
      />

      <div className="flex items-start gap-5">
        <div className="min-w-0 flex-1">
          <ProductTable
            products={filteredProducts}
            suppliers={suppliers}
            supplierCompanies={supplierCompanies}
            selectedProductId={detailProductId}
            selectedProduct={detailProduct}
            onSelectProduct={handleSelectProduct}
            onToggleActive={handleRequestToggleActive}
            onEdit={handleOpenEditModal}
          />
        </div>

        {showProductModal && (
          <ProductFormModal
            editingProduct={editingProduct}
            onClose={() => {
              setShowProductModal(false);
              setEditingProduct(null);
            }}
          />
        )}

        {showCategoryModal && (
          <CategoryManagerModal
            onClose={() => setShowCategoryModal(false)}
            onCategoryRenamed={(oldName, newName) => {
              setSelectedCategories((prev) =>
                prev.map((cat) => (cat === oldName ? newName : cat))
              );
            }}
            onCategoryDeleted={(deletedName) => {
              setSelectedCategories((prev) => {
                if (!prev.includes(deletedName)) return prev;
                setDetailProductId(null);
                return prev.filter((cat) => cat !== deletedName);
              });
            }}
          />
        )}
      </div>
    </div>
  );
}
