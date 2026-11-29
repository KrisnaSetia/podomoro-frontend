import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { FolderCog, Plus } from 'lucide-react';
import { CategoryManagerModal } from '@/src/components/modal/store-management/CategoryManagerModal';
import { ProductFormModal } from '@/src/components/modal/store-management/ProductFormModal';
import { ProductFilterBar } from '@/src/components/store-management/products/ProductFilterBar';
import { ProductTable } from '@/src/components/store-management/products/ProductTable';
import { useStore } from '@/src/context/StoreContext';
import type { Product, ProductCategory } from '@/src/types/pos';

export function MasterProductsPage() {
  const {
    products,
    categories,
    suppliers,
    toggleProductActive,
    openConfirmDialog,
    showToast,
  } = useStore();

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ProductCategory>(
    'ALL'
  );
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
      if (categoryFilter !== 'ALL' && prod.category !== categoryFilter) {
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
  }, [products, deferredSearch, categoryFilter]);

  const handleSearchChange = useCallback((next: string) => {
    setSearch(next);
    setDetailProductId(null);
  }, []);

  const handleCategoryFilterChange = useCallback(
    (next: 'ALL' | ProductCategory) => {
      setCategoryFilter(next);
      setDetailProductId(null);
    },
    []
  );

  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setShowProductModal(true);
  };

  const handleOpenEditModal = useCallback((prod: Product) => {
    setEditingProduct(prod);
    setShowProductModal(true);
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
            onClick={() => setShowCategoryModal(true)}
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
        categoryFilter={categoryFilter}
        categories={categories}
        totalProductCount={products.length}
        onSearchChange={handleSearchChange}
        onCategoryFilterChange={handleCategoryFilterChange}
      />

      <ProductTable
        products={filteredProducts}
        suppliers={suppliers}
        selectedProductId={detailProductId}
        selectedProduct={detailProduct}
        onSelectProduct={setDetailProductId}
        onToggleActive={handleRequestToggleActive}
        onEdit={handleOpenEditModal}
      />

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
            if (categoryFilter === oldName) {
              setCategoryFilter(newName);
            }
          }}
          onCategoryDeleted={(deletedName) => {
            if (categoryFilter === deletedName) {
              setCategoryFilter('ALL');
              setDetailProductId(null);
            }
          }}
        />
      )}
    </div>
  );
}
