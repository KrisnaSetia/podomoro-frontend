import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FolderCog,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import { useCatalog } from '@/src/context/CatalogContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { ProductCategory } from '@/src/types/pos';

export function hasDistributorPrefix(rawName: string): boolean {
  return /^(pt|cv|ud)(\.|\s|$)/i.test(rawName.trim());
}

interface CategoryManagerModalProps {
  onClose: () => void;
  onCategoryRenamed?: (oldName: ProductCategory, newName: ProductCategory) => void;
  onCategoryDeleted?: (deletedName: ProductCategory) => void;
}

export function CategoryManagerModal({
  onClose,
  onCategoryRenamed,
  onCategoryDeleted,
}: CategoryManagerModalProps) {
  const {
    categories,
    products,
    addCategory,
    renameCategory,
    assignProductsToCategory,
    deleteCategory,
  } = useCatalog();
  const { openConfirmDialog, showToast } = useUiFeedback();

  // Add new category form
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addError, setAddError] = useState('');

  // Inline rename state
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [renameError, setRenameError] = useState('');

  // Assign products sub-view state
  const [assignTargetCategory, setAssignTargetCategory] =
    useState<ProductCategory | null>(null);
  const [assignSearch, setAssignSearch] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);

  const productCountByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const cat of categories) {
      map[cat] = 0;
    }
    for (const prod of products) {
      map[prod.category] = (map[prod.category] ?? 0) + 1;
    }
    return map;
  }, [categories, products]);

  const trimmedNewName = newCategoryName.trim().replace(/\s+/g, ' ');
  const isNewDuplicate =
    trimmedNewName.length > 0 &&
    categories.some((c) => c.toLowerCase() === trimmedNewName.toLowerCase());
  const isNewDistributorLike = hasDistributorPrefix(newCategoryName);

  const trimmedRename = renameDraft.trim().replace(/\s+/g, ' ');
  const isRenameDistributorLike =
    editingCategory !== null && hasDistributorPrefix(renameDraft);

  const handleAddCategory = () => {
    const result = addCategory(newCategoryName);
    if (!result.ok || !result.category) {
      const msg = result.error ?? 'Gagal menambahkan kategori.';
      setAddError(msg);
      showToast('error', msg, 'Kategori Ditolak');
      return;
    }
    setNewCategoryName('');
    setAddError('');
    showToast(
      'success',
      `Kategori "${result.category}" berhasil ditambahkan dan langsung tersedia di form barang & Kasir POS.`,
      'Kategori Ditambahkan'
    );
  };

  const handleStartRename = (cat: ProductCategory) => {
    setEditingCategory(cat);
    setRenameDraft(cat);
    setRenameError('');
  };

  const handleSaveRename = (oldName: ProductCategory) => {
    const result = renameCategory(oldName, renameDraft);
    if (!result.ok || !result.category) {
      const msg = result.error ?? 'Gagal mengubah nama kategori.';
      setRenameError(msg);
      showToast('error', msg, 'Nama Kategori Ditolak');
      return;
    }
    if (result.category !== oldName) {
      onCategoryRenamed?.(oldName, result.category);
      showToast(
        'success',
        `Kategori "${oldName}" berhasil diubah menjadi "${result.category}". Seluruh barang terkait ikut diperbarui.`,
        'Nama Kategori Diperbarui'
      );
    }
    setEditingCategory(null);
    setRenameDraft('');
    setRenameError('');
  };

  const handleRequestDelete = (cat: ProductCategory, count: number) => {
    if (count > 0) return;
    openConfirmDialog({
      title: 'Hapus Kategori Ini?',
      message: `Kategori "${cat}" (0 barang) akan dihapus dari daftar kategori dan filter Kasir POS.`,
      confirmLabel: 'Ya, Hapus Kategori',
      cancelLabel: 'Batal',
      tone: 'danger',
      onConfirm: () => {
        const res = deleteCategory(cat);
        if (!res.ok) {
          showToast('error', res.error ?? 'Gagal menghapus kategori.');
          return;
        }
        onCategoryDeleted?.(cat);
        showToast(
          'success',
          `Kategori "${cat}" berhasil dihapus.`,
          'Kategori Dihapus'
        );
      },
    });
  };

  // Assign to Items handlers
  const handleOpenAssign = (cat: ProductCategory) => {
    setAssignTargetCategory(cat);
    setAssignSearch('');
    setSelectedProductIds([]);
  };

  const filteredAssignProducts = useMemo(() => {
    if (!assignTargetCategory) return [];
    const q = assignSearch.trim().toLowerCase();
    const list = products.filter((prod) => {
      if (!q) return true;
      return (
        prod.name.toLowerCase().includes(q) ||
        (prod.brand ?? '').toLowerCase().includes(q) ||
        prod.category.toLowerCase().includes(q)
      );
    });
    // Sort products NOT yet in target category first for fast selection
    return [...list].sort((a, b) => {
      const aIn = a.category === assignTargetCategory ? 1 : 0;
      const bIn = b.category === assignTargetCategory ? 1 : 0;
      if (aIn !== bIn) return aIn - bIn;
      return a.name.localeCompare(b.name);
    });
  }, [products, assignSearch, assignTargetCategory]);

  const selectableFilteredIds = useMemo(
    () =>
      filteredAssignProducts
        .filter((p) => p.category !== assignTargetCategory)
        .map((p) => p.id),
    [filteredAssignProducts, assignTargetCategory]
  );

  const toggleAssignProduct = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleSelectAllFiltered = () => {
    setSelectedProductIds((prev) => {
      const set = new Set(prev);
      for (const id of selectableFilteredIds) {
        set.add(id);
      }
      return Array.from(set);
    });
  };

  const handleConfirmAssign = () => {
    if (!assignTargetCategory) return;
    if (selectedProductIds.length === 0) {
      showToast(
        'error',
        'Centang minimal 1 barang terlebih dahulu untuk dimasukkan ke kategori ini.'
      );
      return;
    }
    const movedCount = assignProductsToCategory(
      assignTargetCategory,
      selectedProductIds
    );
    showToast(
      'success',
      `${movedCount} barang berhasil dipindahkan ke kategori "${assignTargetCategory}".`,
      'Barang Berhasil Dimasukkan'
    );
    setAssignTargetCategory(null);
    setSelectedProductIds([]);
    setAssignSearch('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-manager-title"
    >
      <div className="w-full max-w-[780px] max-h-[90vh] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_56px_-16px_rgba(28,52,44,0.32)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {assignTargetCategory ? (
              <button
                type="button"
                onClick={() => {
                  setAssignTargetCategory(null);
                  setSelectedProductIds([]);
                }}
                className="min-h-[40px] px-3 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
                <FolderCog className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2
                id="category-manager-title"
                className="text-lg font-extrabold text-[#1C342C] truncate"
              >
                {assignTargetCategory
                  ? `Pilih Barang → ${assignTargetCategory}`
                  : 'Kelola Kategori Produk'}
              </h2>
              <p className="text-xs text-[#526B65]">
                {assignTargetCategory
                  ? 'Centang beberapa barang sekaligus untuk langsung dimasukkan ke kategori ini'
                  : 'Tambah, ubah nama, tetapkan barang massal, atau hapus kategori kosong (tersinkronisasi langsung ke Kasir POS)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kelola kategori"
            className="w-10 h-10 rounded-xl border border-[#DFE5DC] text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* BODY: Either Main Category Manager OR Assign-to-Items Sub-View */}
        {assignTargetCategory ? (
          <>
            <div className="p-5 pb-3 border-b border-[#ECEFE9] bg-[#F6F5F0]/70 space-y-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={assignSearch}
                    onChange={(e) => setAssignSearch(e.target.value)}
                    placeholder="Cari nama barang, merek, atau kategori saat ini..."
                    className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                  />
                  {assignSearch && (
                    <button
                      type="button"
                      onClick={() => setAssignSearch('')}
                      aria-label="Hapus pencarian barang"
                      className="w-8 h-8 rounded-lg text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  disabled={selectableFilteredIds.length === 0}
                  onClick={handleSelectAllFiltered}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] disabled:opacity-50 disabled:cursor-not-allowed text-[#1C342C] text-xs font-bold cursor-pointer"
                >
                  Pilih Semua ({selectableFilteredIds.length})
                </button>
                {selectedProductIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedProductIds([])}
                    className="min-h-[44px] px-3 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EFEFE8] text-[#526B65] text-xs font-semibold cursor-pointer"
                  >
                    Bersihkan Pilihan
                  </button>
                )}
              </div>
              <p className="text-xs text-[#526B65]">
                Saat ini kategori{' '}
                <strong className="text-[#1C342C]">{assignTargetCategory}</strong>{' '}
                memiliki{' '}
                <strong className="text-[#1C342C] tabular-nums">
                  {productCountByCategory[assignTargetCategory] ?? 0} barang
                </strong>
                . Dipilih untuk dimasukkan:{' '}
                <strong className="text-[#506F57] tabular-nums">
                  {selectedProductIds.length} barang
                </strong>
                .
              </p>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-2">
              {filteredAssignProducts.map((prod) => {
                const alreadyInCategory = prod.category === assignTargetCategory;
                const isChecked =
                  alreadyInCategory || selectedProductIds.includes(prod.id);

                return (
                  <label
                    key={prod.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                      alreadyInCategory
                        ? 'bg-[#EAF3E7]/50 border-[#A9CD9E]/70 cursor-default'
                        : isChecked
                        ? 'bg-[#EAF3E7] border-[#506F57] cursor-pointer'
                        : 'bg-[#FCFBF8] border-[#DFE5DC] hover:bg-[#F6F5F0] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={alreadyInCategory}
                        onChange={() => {
                          if (!alreadyInCategory) toggleAssignProduct(prod.id);
                        }}
                        className="w-5 h-5 accent-[#1C342C] rounded shrink-0 cursor-pointer disabled:cursor-default"
                      />
                      <ProductThumbnail
                        imageUrl={prod.imageUrl}
                        name={prod.name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1C342C] truncate">
                          {prod.name}
                        </p>
                        <p className="text-xs text-[#6F866C] truncate">
                          {prod.brand || prod.category}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {alreadyInCategory ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-[11px] font-bold">
                          <Check className="w-3.5 h-3.5 text-[#506F57]" />
                          <span>Sudah di kategori ini</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-[#EFEFE8] text-[#435B4D] text-[11px] font-semibold">
                          Saat ini: {prod.category}
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}

              {filteredAssignProducts.length === 0 && (
                <p className="py-10 text-center text-sm text-[#6F866C]">
                  Tidak ada barang yang cocok dengan kata kunci pencarian.
                </p>
              )}
            </div>

            <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAssignTargetCategory(null);
                  setSelectedProductIds([]);
                }}
                className="min-h-[46px] px-5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EFEFE8] text-[#435B4D] text-sm font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={selectedProductIds.length === 0}
                onClick={handleConfirmAssign}
                className={`min-h-[46px] px-6 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors ${
                  selectedProductIds.length > 0
                    ? 'bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] cursor-pointer'
                    : 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
                }`}
              >
                <ListChecks className="w-4 h-4" />
                <span>
                  Masukkan {selectedProductIds.length} Barang ke{' '}
                  {assignTargetCategory}
                </span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
              {/* Section 1: Add New Category */}
              <div className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-3">
                <label
                  htmlFor="new-category-input"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#435B4D]"
                >
                  Tambah Kategori Baru
                </label>

                <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
                  <input
                    id="new-category-input"
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => {
                      setNewCategoryName(e.target.value);
                      if (addError) setAddError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                    placeholder="Contoh: Sabun & Kebersihan, Jajanan, Obat Warung..."
                    className="flex-1 min-w-[220px] min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                  />
                  <button
                    type="button"
                    disabled={!trimmedNewName || isNewDuplicate}
                    onClick={handleAddCategory}
                    className={`min-h-[44px] px-5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 ${
                      trimmedNewName && !isNewDuplicate
                        ? 'bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] cursor-pointer'
                        : 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Kategori</span>
                  </button>
                </div>

                {/* Live Case-Insensitive Duplicate Notice */}
                {isNewDuplicate && (
                  <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    Kategori dengan nama yang sama sudah ada (pengecekan tidak membedakan huruf besar/kecil).
                  </p>
                )}

                {addError && !isNewDuplicate && (
                  <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    {addError}
                  </p>
                )}

                {/* FR Yellow Warning for PT / CV / UD distributor names */}
                {isNewDistributorLike && (
                  <div
                    role="alert"
                    className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs font-semibold text-amber-900 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Peringatan: Nama yang diawali <strong>PT / CV / UD</strong>{' '}
                      terlihat seperti nama distributor. Sesuai aturan, nama
                      distributor sebaiknya dicatat di menu{' '}
                      <strong>Supplier &amp; Sales</strong>, bukan sebagai
                      Kategori produk.
                    </span>
                  </div>
                )}
              </div>

              {/* Section 2: Category List Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#435B4D]">
                    Daftar Kategori ({categories.length})
                  </h3>
                  <span className="text-[11px] text-[#6F866C]">
                    Kategori hanya bisa dihapus jika jumlah barangnya 0
                  </span>
                </div>

                <div className="rounded-2xl border border-[#DFE5DC] overflow-hidden bg-[#FCFBF8]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F6F5F0] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]">
                          <th className="py-3 px-4">Nama Kategori</th>
                          <th className="py-3 px-4">Jumlah Barang</th>
                          <th className="py-3 px-4 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECEFE9] text-sm">
                        {categories.map((cat) => {
                          const count = productCountByCategory[cat] ?? 0;
                          const isEditingThis = editingCategory === cat;

                          return (
                            <tr
                              key={cat}
                              className="hover:bg-[#F6F5F0]/60 transition-colors"
                            >
                              <td className="py-3 px-4">
                                {isEditingThis ? (
                                  <div className="space-y-2 max-w-[290px]">
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        value={renameDraft}
                                        onChange={(e) => {
                                          setRenameDraft(e.target.value);
                                          if (renameError) setRenameError('');
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleSaveRename(cat);
                                          }
                                          if (e.key === 'Escape') {
                                            setEditingCategory(null);
                                          }
                                        }}
                                        autoFocus
                                        className="flex-1 min-w-0 min-h-[38px] px-2.5 rounded-lg border border-[#506F57] bg-[#FCFBF8] text-sm font-bold text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40"
                                      />
                                      <button
                                        type="button"
                                        disabled={!trimmedRename}
                                        onClick={() => handleSaveRename(cat)}
                                        className="min-h-[38px] px-3 rounded-lg bg-[#506F57] hover:bg-[#435B4D] disabled:opacity-50 text-[#FCFBF8] text-xs font-bold cursor-pointer shrink-0"
                                      >
                                        Simpan
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingCategory(null);
                                          setRenameError('');
                                        }}
                                        className="min-h-[38px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] text-[#526B65] text-xs font-semibold cursor-pointer shrink-0"
                                      >
                                        Batal
                                      </button>
                                    </div>
                                    {renameError && (
                                      <p className="text-[11px] font-semibold text-red-700">
                                        {renameError}
                                      </p>
                                    )}
                                    {isRenameDistributorLike && (
                                      <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                        <span>
                                          Nama diawali PT/CV/UD terlihat seperti
                                          distributor, bukan kategori produk.
                                        </span>
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <span className="font-bold text-[#1C342C]">
                                    {cat}
                                  </span>
                                )}
                              </td>

                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums ${
                                    count > 0
                                      ? 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]/70'
                                      : 'bg-[#EFEFE8] text-[#6F866C]'
                                  }`}
                                >
                                  {count} barang
                                </span>
                              </td>

                              <td className="py-3 px-4 whitespace-nowrap text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleStartRename(cat)}
                                    className="min-h-[38px] px-3 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[#506F57]" />
                                    <span>Ubah Nama</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleOpenAssign(cat)}
                                    className="min-h-[38px] px-3 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <ListChecks className="w-3.5 h-3.5 text-[#506F57]" />
                                    <span>Pilih Barang</span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={count > 0}
                                    onClick={() =>
                                      handleRequestDelete(cat, count)
                                    }
                                    title={
                                      count > 0
                                        ? 'Pindahkan seluruh barang dari kategori ini sebelum menghapus'
                                        : `Hapus kategori ${cat}`
                                    }
                                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                                      count === 0
                                        ? 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer'
                                        : 'border-[#E6EAE4] bg-[#F4F5F3] text-[#9AA89D] cursor-not-allowed'
                                    }`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Hapus</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex justify-end shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-6 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
