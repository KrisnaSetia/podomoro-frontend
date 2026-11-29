import { useCallback, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ImagePlus,
  X,
} from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import { hasDistributorPrefix } from '@/src/components/modal/store-management/CategoryManagerModal';
import { ProductUnitTierEditor } from '@/src/components/store-management/products/ProductUnitTierEditor';
import { ProductVariantEditor } from '@/src/components/store-management/products/ProductVariantEditor';
import {
  buildChildUnitDraftsFromSection2,
  buildInitial4SectionState,
  buildParentConfigFromSection2,
  buildProductUnitsFromDraft,
  buildVariantsFromDraft,
  computeBaseCostPer1FromSection2,
  computeBranchInitialStockBase,
  createZeroBranchStock,
  extractShortUnitName,
  recalculateChildUnitRows,
  type BranchMultiUnitStock,
  type ChildUnitRowDraft,
  type Section2Draft,
  type VariantRowDraft,
} from '@/src/components/store-management/products/productFormHelpers';
import { useStore } from '@/src/context/StoreContext';
import { BRANCHES } from '@/src/data/accounts';
import type { BranchId } from '@/src/types/auth';
import type {
  PackagingPreset,
  Product,
  ProductCategory,
} from '@/src/types/pos';
import {
  detectUnitFamily,
  formatCostRupiah,
  formatStockBaseWithUnits,
} from '@/src/utils/posHelpers';

interface ProductFormModalProps {
  editingProduct: Product | null;
  onClose: () => void;
}

function compressImageToDataUrl(
  file: File,
  maxSize = 360
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          URL.revokeObjectURL(objectUrl);
          resolve(compressed);
          return;
        }
      } catch {
        // fallback below
      }
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Gagal membaca gambar'));
      reader.readAsDataURL(file);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Gagal membaca gambar'));
      reader.readAsDataURL(file);
    };
    img.src = objectUrl;
  });
}

export function ProductFormModal({
  editingProduct,
  onClose,
}: ProductFormModalProps) {
  const {
    categories,
    supplierCompanies,
    addCategory,
    addProduct,
    updateProduct,
    showToast,
  } = useStore();

  const defaultSupplierId = supplierCompanies[0]?.id ?? 'sup-indofood';
  const initial = useMemo(
    () =>
      buildInitial4SectionState(editingProduct, categories, defaultSupplierId),
    // Only recompute when switching which product is being edited
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editingProduct]
  );

  const [name, setName] = useState(initial.name);
  const [category, setCategory] = useState<ProductCategory>(initial.category);
  const [supplierId, setSupplierId] = useState(initial.supplierId);
  const [imageUrl, setImageUrl] = useState(initial.imageUrl);

  const [section2, setSection2] = useState<Section2Draft>(initial.section2);
  const [hasGeneratedUnits, setHasGeneratedUnits] = useState(
    initial.hasGeneratedUnits
  );
  const [childRows, setChildRows] = useState<ChildUnitRowDraft[]>(
    initial.childRows
  );
  const [variantRows, setVariantRows] = useState<VariantRowDraft[]>(
    initial.variantRows
  );

  const [hasInitialStock, setHasInitialStock] = useState(
    Boolean(editingProduct) || initial.hasInitialStock
  );
  const [branchUnitStocks, setBranchUnitStocks] =
    useState<BranchMultiUnitStock>(initial.branchUnitStocks);

  const [formError, setFormError] = useState('');
  const [showQuickCategory, setShowQuickCategory] = useState(false);
  const [quickCategoryName, setQuickCategoryName] = useState('');
  const [quickCategoryError, setQuickCategoryError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const section2Ref = useRef(section2);
  section2Ref.current = section2;
  const childRowsRef = useRef(childRows);
  childRowsRef.current = childRows;

  const handleQuickAddCategory = () => {
    const result = addCategory(quickCategoryName);
    if (!result.ok || !result.category) {
      const msg = result.error ?? 'Gagal menambahkan kategori baru.';
      setQuickCategoryError(msg);
      showToast('error', msg, 'Kategori Ditolak');
      return;
    }
    setCategory(result.category);
    setQuickCategoryName('');
    setQuickCategoryError('');
    setShowQuickCategory(false);
    showToast(
      'success',
      `Kategori "${result.category}" berhasil ditambahkan dan langsung dipilih.`,
      'Kategori Baru Ditambahkan'
    );
  };

  const handleImageFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void compressImageToDataUrl(file)
      .then((dataUrl) => {
        if (dataUrl) setImageUrl(dataUrl);
      })
      .catch(() => {
        showToast('error', 'Gagal memproses file foto produk.');
      });
    e.target.value = '';
  };

  const handleChangeSection2 = useCallback((patch: Partial<Section2Draft>) => {
    setSection2((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyPreset = useCallback((preset: PackagingPreset) => {
    setSection2((prev) => ({
      ...prev,
      presetId: preset.id,
      parentUnitName: preset.parentUnitName,
      containedQtyPerParent: String(preset.containedQtyPerParent),
      containedUnitLabel: preset.containedUnitLabel,
      smallestChildValue: String(preset.smallestChildValue),
      smallestChildUnit: preset.smallestChildUnit,
      intermediateName: preset.intermediateUnit?.name ?? '',
      intermediateQtyPerChild: preset.intermediateUnit
        ? String(preset.intermediateUnit.qtyPerChild)
        : '',
    }));
  }, []);

  const handleSubmitSection2 = useCallback(() => {
    const currentS2 = section2Ref.current;
    const containedNum = Number(currentS2.containedQtyPerParent);
    const childNum = Number(currentS2.smallestChildValue);
    if (
      !currentS2.parentUnitName.trim() ||
      !containedNum ||
      containedNum <= 0 ||
      !currentS2.containedUnitLabel.trim() ||
      !childNum ||
      childNum <= 0 ||
      !currentS2.smallestChildUnit.trim()
    ) {
      const msg =
        'Lengkapi Parent Unit, Isi per Parent Unit, dan Child Unit Terkecil sebelum Submit.';
      setFormError(msg);
      showToast('error', msg, 'Pengaturan Satuan Belum Lengkap');
      return;
    }

    const generated = buildChildUnitDraftsFromSection2(
      currentS2,
      childRowsRef.current
    );
    setChildRows(generated);
    setHasGeneratedUnits(true);
    setFormError('');

    if (!editingProduct) {
      setBranchUnitStocks((prev) =>
        Object.keys(prev.C1).length === 0
          ? createZeroBranchStock(generated)
          : prev
      );
    }
  }, [editingProduct, showToast]);

  const handleUpdateChildRow = useCallback(
    (rowId: string, patch: Partial<ChildUnitRowDraft>) => {
      setChildRows((prev) =>
        prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r))
      );
    },
    []
  );

  const handleAddCustomChildRow = useCallback(
    (customName: string, qtyPerRef: number, refRowId: string) => {
      const currentS2 = section2Ref.current;
      const baseCostPer1 = computeBaseCostPer1FromSection2(currentS2);
      const newRowId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

      setChildRows((prev) => {
        const refRow = prev.find((r) => r.rowId === refRowId);
        const newConv = refRow ? refRow.conversion * qtyPerRef : qtyPerRef;

        const newRow: ChildUnitRowDraft = {
          rowId: newRowId,
          name: customName,
          shortLabel: extractShortUnitName(customName),
          qtyPerRef: String(qtyPerRef),
          refRowId,
          baseReferenceLabel: refRow
            ? `${qtyPerRef} ${refRow.name}`
            : String(qtyPerRef),
          conversion: newConv,
          costPrice: baseCostPer1 > 0 ? baseCostPer1 * newConv : 0,
          sellPrice: '',
          barcode: '',
          isMandatoryTemplate: false,
          isParentUnitRow: false,
          isLockedBase: false,
        };

        const insertIdx = prev.findIndex((r) => r.isParentUnitRow);
        const nextRows =
          insertIdx >= 0
            ? [...prev.slice(0, insertIdx), newRow, ...prev.slice(insertIdx)]
            : [...prev, newRow];

        return recalculateChildUnitRows(nextRows, baseCostPer1);
      });
    },
    []
  );

  const handleRemoveChildRow = useCallback((rowId: string) => {
    setChildRows((prev) => prev.filter((r) => r.rowId !== rowId));
    setVariantRows((prev) => prev.filter((v) => v.unitRowId !== rowId));
  }, []);

  const handleAddVariantRows = useCallback((newRows: VariantRowDraft[]) => {
    setVariantRows((prev) => [...prev, ...newRows]);
  }, []);

  const handleUpdateVariantRow = useCallback(
    (rowId: string, patch: Partial<VariantRowDraft>) => {
      setVariantRows((prev) =>
        prev.map((v) => (v.rowId === rowId ? { ...v, ...patch } : v))
      );
    },
    []
  );

  const handleRemoveVariantRow = useCallback((rowId: string) => {
    setVariantRows((prev) => prev.filter((v) => v.rowId !== rowId));
  }, []);

  const handleBranchUnitStockChange = (
    branchId: BranchId,
    rowId: string,
    value: string
  ) => {
    setBranchUnitStocks((prev) => ({
      ...prev,
      [branchId]: {
        ...prev[branchId],
        [rowId]: value,
      },
    }));
  };

  const failValidation = (message: string) => {
    setFormError(message);
    showToast('error', message, 'Data Belum Lengkap');
  };

  const handleSaveProduct = () => {
    if (!name.trim()) {
      failValidation('Nama barang wajib diisi.');
      return;
    }

    if (!hasGeneratedUnits || childRows.length === 0) {
      failValidation(
        'Klik tombol "Submit & Hitung Turunan" di Section 2 terlebih dahulu untuk membentuk daftar satuan.'
      );
      return;
    }

    const parentConfig = buildParentConfigFromSection2(section2);
    const isPendingCost = parentConfig.totalReferenceCost <= 0;
    const builtUnits = buildProductUnitsFromDraft(
      childRows,
      section2.hasVariants,
      isPendingCost
    );

    const builtVariants = section2.hasVariants
      ? buildVariantsFromDraft(variantRows, builtUnits)
      : [];

    if (section2.hasVariants && builtVariants.length === 0) {
      failValidation(
        'Karena opsi Varian = Ya, tambahkan minimal 1 varian di Section 4.'
      );
      return;
    }

    const hasAnySellPrice =
      builtUnits.some((u) => u.price > 0) ||
      builtVariants.some((v) => v.price > 0);
    if (!hasAnySellPrice) {
      failValidation(
        'Minimal 1 satuan di Section 3 wajib diisi Harga Jualnya (> Rp 0).'
      );
      return;
    }

    if (!isPendingCost) {
      for (const u of builtUnits) {
        if (u.price > 0 && u.price < u.costPrice) {
          failValidation(
            `Harga jual ${u.label} (${u.price.toLocaleString('id-ID')}) lebih rendah dari modal otomatis (${formatCostRupiah(u.costPrice)}).`
          );
          return;
        }
      }
      for (const v of builtVariants) {
        const unitCost =
          builtUnits.find((u) => u.id === v.unitId)?.costPrice ?? 0;
        if (v.price > 0 && v.price < unitCost) {
          failValidation(
            `Harga jual varian ${v.variantName} (${v.unitLabel}) lebih rendah dari modal otomatis (${formatCostRupiah(unitCost)}).`
          );
          return;
        }
      }
    }

    const seenBarcodes = new Set<string>();
    const barcodesToCheck = section2.hasVariants
      ? builtVariants.map((v) => v.barcode)
      : builtUnits.map((u) => u.barcode);
    for (const rawBc of barcodesToCheck) {
      const cleaned = rawBc.trim().toLowerCase();
      if (!cleaned) continue;
      if (seenBarcodes.has(cleaned)) {
        failValidation(
          `Barcode "${rawBc}" terdeteksi ganda. Setiap barcode harus unik.`
        );
        return;
      }
      seenBarcodes.add(cleaned);
    }

    const unitFamily = detectUnitFamily(section2.containedUnitLabel);
    const isBulk = unitFamily === 'weight' || unitFamily === 'volume';

    const primaryBarcode =
      (section2.hasVariants
        ? builtVariants.find((v) => v.barcode)?.barcode
        : builtUnits.find((u) => u.barcode && u.price > 0)?.barcode ||
          builtUnits.find((u) => u.barcode)?.barcode) ?? '';

    const stockByBranch: Record<BranchId, number> =
      hasInitialStock || Boolean(editingProduct)
        ? {
            C1: computeBranchInitialStockBase('C1', branchUnitStocks, childRows),
            C2: computeBranchInitialStockBase('C2', branchUnitStocks, childRows),
            C3: computeBranchInitialStockBase('C3', branchUnitStocks, childRows),
          }
        : { C1: 0, C2: 0, C3: 0 };

    const defaultMinStock = isBulk
      ? 5000
      : Math.max(10, Math.round(parentConfig.conversionToBase * 0.5));

    const payload: Omit<Product, 'id'> = {
      barcode: primaryBarcode,
      name: name.trim(),
      category,
      supplierId,
      imageUrl: imageUrl.trim() || undefined,
      isBulk,
      hasVariants: section2.hasVariants,
      costStatus: isPendingCost ? 'pending' : 'set',
      parentUnitConfig: parentConfig,
      stockByBranch,
      minStockBase: editingProduct ? initial.minStockBase : defaultMinStock,
      units: builtUnits,
      variants: section2.hasVariants ? builtVariants : undefined,
      isBestSeller: editingProduct ? initial.isBestSeller : false,
      soldCount: editingProduct ? initial.soldCount : 0,
    };

    if (editingProduct) {
      updateProduct(editingProduct.id, payload);
      showToast(
        'success',
        `Perubahan pada "${name.trim()}" berhasil disimpan ke seluruh cabang.`,
        'Barang Berhasil Diperbarui'
      );
    } else {
      addProduct(payload, {
        recordInitialStockAsSaldoAwal: hasInitialStock,
      });
      showToast(
        'success',
        isPendingCost
          ? `Barang "${name.trim()}" tersimpan dengan status Modal Belum Diatur.`
          : `Barang "${name.trim()}" berhasil ditambahkan ke katalog 3 cabang.`,
        'Barang Berhasil Ditambahkan'
      );
    }

    onClose();
  };

  const eligibleStockRows = useMemo(
    () => childRows.filter((r) => r.conversion >= 1),
    [childRows]
  );

  const stockPreviewMeta = useMemo(() => {
    if (!hasGeneratedUnits || (!hasInitialStock && !editingProduct)) {
      return null;
    }
    const units = buildProductUnitsFromDraft(
      childRows,
      section2.hasVariants,
      true
    );
    const cfg = buildParentConfigFromSection2(section2);
    return {
      isBulk: cfg.unitFamily === 'weight' || cfg.unitFamily === 'volume',
      units,
      parentUnitConfig: cfg,
    };
  }, [hasGeneratedUnits, hasInitialStock, editingProduct, childRows, section2]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[920px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_56px_-16px_rgba(28,52,44,0.32)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#1C342C]">
              {editingProduct ? 'Edit Data Barang' : 'Tambah Barang Baru'}
            </h2>
            <p className="text-xs text-[#526B65]">
              Alur 4 Section: Identitas Barang → Pengaturan Satuan &amp; Modal → Child Unit → Varian &amp; Stok Awal
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form barang"
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* SECTION 1: IDENTITAS BARANG */}
          <section className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-3">
            <div>
              <span className="inline-block px-2 py-0.5 rounded-md bg-[#1C342C] text-[#FCFBF8] text-[10px] font-extrabold uppercase tracking-wider mb-1">
                Section 1
              </span>
              <h3 className="text-sm font-bold text-[#1C342C]">
                Identitas Barang
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-4">
              <div className="rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] p-3.5 flex flex-col items-center justify-center text-center gap-2">
                <ProductThumbnail
                  imageUrl={imageUrl}
                  name={name || 'Foto Produk'}
                  size="lg"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileUpload}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[36px] px-3 rounded-lg border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[#506F57]" />
                    <span>{imageUrl ? 'Ganti Foto' : 'Pilih Foto'}</span>
                  </button>
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FFFFFF] hover:bg-red-50 hover:text-red-700 text-[#526B65] text-xs font-semibold cursor-pointer"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#435B4D] mb-1">
                    Nama Barang
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Lada Putih Curah / Susu Sachet"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-semibold text-[#1C342C]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#435B4D] mb-1">
                      Kategori
                    </label>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={category}
                        onChange={(e) =>
                          setCategory(e.target.value as ProductCategory)
                        }
                        className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
                      >
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setShowQuickCategory((prev) => !prev);
                          setQuickCategoryError('');
                        }}
                        className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                          showQuickCategory
                            ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                            : 'border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C]'
                        }`}
                      >
                        + Baru
                      </button>
                    </div>

                    {showQuickCategory && (
                      <div className="mt-2 p-2.5 rounded-xl bg-[#FCFBF8] border border-[#A9CD9E] space-y-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={quickCategoryName}
                            onChange={(e) => {
                              setQuickCategoryName(e.target.value);
                              if (quickCategoryError) setQuickCategoryError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleQuickAddCategory();
                              }
                            }}
                            placeholder="Nama kategori baru..."
                            className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-xs font-semibold text-[#1C342C]"
                          />
                          <button
                            type="button"
                            onClick={handleQuickAddCategory}
                            className="min-h-[36px] px-3 rounded-lg bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-xs font-bold cursor-pointer shrink-0"
                          >
                            Simpan
                          </button>
                        </div>
                        {quickCategoryError && (
                          <p className="text-[11px] font-semibold text-red-700">
                            {quickCategoryError}
                          </p>
                        )}
                        {hasDistributorPrefix(quickCategoryName) && (
                          <p className="text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                              Awalan PT / CV / UD terlihat seperti nama distributor.
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#435B4D] mb-1">
                      Supplier Utama
                    </label>
                    <select
                      value={supplierId}
                      onChange={(e) => setSupplierId(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
                    >
                      {supplierCompanies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#435B4D] mb-1">
                    Tautan Foto Produk (Opsional)
                  </label>
                  <input
                    type="text"
                    value={imageUrl.startsWith('data:') ? '' : imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder={
                      imageUrl.startsWith('data:')
                        ? 'Foto dari file perangkat sudah terpasang'
                        : 'https://... (kosongkan jika tidak perlu)'
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-xs text-[#1C342C]"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 2 & SECTION 3 */}
          <ProductUnitTierEditor
            section2={section2}
            hasGeneratedUnits={hasGeneratedUnits}
            childRows={childRows}
            onChangeSection2={handleChangeSection2}
            onApplyPreset={handleApplyPreset}
            onSubmitSection2={handleSubmitSection2}
            onUpdateChildRow={handleUpdateChildRow}
            onAddCustomChildRow={handleAddCustomChildRow}
            onRemoveChildRow={handleRemoveChildRow}
          />

          {/* SECTION 4: PENGATURAN VARIAN */}
          {hasGeneratedUnits && section2.hasVariants && (
            <ProductVariantEditor
              childRows={childRows}
              variantRows={variantRows}
              onAddVariantRows={handleAddVariantRows}
              onUpdateVariantRow={handleUpdateVariantRow}
              onRemoveVariantRow={handleRemoveVariantRow}
            />
          )}

          {/* PANEL OPSIONAL: STOK AWAL GUDANG (MIGRASI BISNIS BERJALAN) */}
          {hasGeneratedUnits && (
            <div className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Boxes className="w-4 h-4 text-[#506F57]" />
                  <div>
                    <p className="text-sm font-bold text-[#1C342C]">
                      Stok Awal di Gudang 3 Cabang (Opsional)
                    </p>
                    <p className="text-xs text-[#526B65]">
                      Default stok = 0. Aktifkan hanya jika barang ini sudah memiliki stok fisik di gudang.
                    </p>
                  </div>
                </div>

                {!editingProduct && (
                  <label className="min-h-[40px] px-3.5 rounded-xl border border-[#A9CD9E] bg-[#FCFBF8] inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={hasInitialStock}
                      onChange={(e) => setHasInitialStock(e.target.checked)}
                      className="w-4 h-4 accent-[#1C342C] cursor-pointer"
                    />
                    <span className="text-xs font-bold text-[#1C342C]">
                      Ada stok di gudang?
                    </span>
                  </label>
                )}
              </div>

              {stockPreviewMeta && (
                <div className="space-y-2.5 pt-1">
                  {BRANCHES.map((branch) => {
                    const branchTotalBase = computeBranchInitialStockBase(
                      branch.id,
                      branchUnitStocks,
                      childRows
                    );
                    return (
                      <div
                        key={branch.id}
                        className="rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1C342C]">
                            {branch.name}
                          </span>
                          <span className="text-xs font-bold text-[#506F57] tabular-nums inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Total:{' '}
                            {formatStockBaseWithUnits(
                              branchTotalBase,
                              stockPreviewMeta
                            )}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {eligibleStockRows.map((row) => (
                            <div key={`${branch.id}-${row.rowId}`}>
                              <label className="block text-[11px] font-semibold text-[#526B65] mb-1 truncate">
                                Jml {row.name}
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={
                                  branchUnitStocks[branch.id]?.[row.rowId] ?? '0'
                                }
                                onChange={(e) =>
                                  handleBranchUnitStockChange(
                                    branch.id,
                                    row.rowId,
                                    e.target.value
                                  )
                                }
                                className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-xs font-bold text-[#1C342C] tabular-nums"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {formError && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {formError}
            </p>
          )}
        </div>

        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-[#435B4D] font-semibold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSaveProduct}
            className="min-h-[46px] px-6 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-bold text-sm cursor-pointer"
          >
            {editingProduct ? 'Simpan Perubahan' : 'Simpan Barang'}
          </button>
        </div>
      </div>
    </div>
  );
}
