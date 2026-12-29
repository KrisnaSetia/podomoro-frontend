import { useCallback, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ImagePlus,
  Package,
} from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import { ModalShell } from '@/src/components/ModalShell';
import { SelectDropdown } from '@/src/components/SelectDropdown';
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
  type VariantBranchMultiUnitStock,
  type VariantRowDraft,
} from '@/src/components/store-management/products/productFormHelpers';
import { useCatalog } from '@/src/context/CatalogContext';
import { useInventory } from '@/src/context/InventoryContext';
import { usePartners } from '@/src/context/PartnerContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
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
  recomputeTotalStockByBranch,
} from '@/src/utils/posHelpers';

interface ProductFormModalProps {
  editingProduct: Product | null;
  onClose: () => void;
}

const DUPLICATE_PRODUCT_NAME_MESSAGE =
  'Nama produk sudah terdaftar di toko ini.';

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
  const { products, categories, addCategory, addProduct, updateProduct } =
    useCatalog();
  const { stockMovements } = useInventory();
  const { suppliers } = usePartners();
  const { activeBranches } = useSettings();
  const { showToast } = useUiFeedback();

  const defaultSupplierId = '';
  const initial = useMemo(
    () =>
      buildInitial4SectionState(
        editingProduct,
        categories,
        defaultSupplierId,
        activeBranches
      ),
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

  const canSetInitialStock = useMemo(() => {
    if (!editingProduct) return true;
    const hasMovements = stockMovements.some(
      (m) => m.productId === editingProduct.id
    );
    if (hasMovements) return false;

    const allBranchStockZero = Object.values(
      editingProduct.stockByBranch ?? {}
    ).every((qty) => (Number(qty) || 0) === 0);
    if (!allBranchStockZero) return false;

    const allVariantStockZero = Object.values(
      editingProduct.variantStockByBranch ?? {}
    ).every((byBranch) =>
      Object.values(byBranch ?? {}).every((qty) => (Number(qty) || 0) === 0)
    );
    return allVariantStockZero;
  }, [editingProduct, stockMovements]);

  const [hasInitialStock, setHasInitialStock] = useState(
    initial.hasInitialStock
  );
  const [branchUnitStocks, setBranchUnitStocks] =
    useState<BranchMultiUnitStock>(initial.branchUnitStocks);
  const [variantBranchUnitStocks, setVariantBranchUnitStocks] =
    useState<VariantBranchMultiUnitStock>(initial.variantBranchUnitStocks);
  const [openVariantStockName, setOpenVariantStockName] = useState<
    string | null
  >(null);

  const [formError, setFormError] = useState('');
  const [nameError, setNameError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showQuickCategory, setShowQuickCategory] = useState(false);
  const [quickCategoryName, setQuickCategoryName] = useState('');
  const [quickCategoryError, setQuickCategoryError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const hasDuplicateProductName = useCallback(
    (rawName: string) => {
      const normalized = rawName.trim().toLowerCase();
      if (!normalized) return false;
      return products.some(
        (p) =>
          p.id !== editingProduct?.id &&
          p.name.trim().toLowerCase() === normalized
      );
    },
    [products, editingProduct?.id]
  );

  const handleNameChange = (nextValue: string) => {
    setName(nextValue);
    if (hasDuplicateProductName(nextValue)) {
      setNameError(DUPLICATE_PRODUCT_NAME_MESSAGE);
    } else if (nameError) {
      setNameError('');
      if (formError === nameError) setFormError('');
    }
  };

  const handleNameBlur = () => {
    if (hasDuplicateProductName(name)) {
      setNameError(DUPLICATE_PRODUCT_NAME_MESSAGE);
    }
  };

  const section2Ref = useRef(section2);
  section2Ref.current = section2;
  const childRowsRef = useRef(childRows);
  childRowsRef.current = childRows;

  const handleQuickAddCategory = async () => {
    const result = await addCategory(quickCategoryName);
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

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_PRODUCT_IMAGE_BYTES = 200 * 1024;

  const handleImageFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
      showToast(
        'error',
        'Format foto tidak didukung. Gunakan file JPG, PNG, atau WEBP.',
        'Format Foto Ditolak'
      );
      e.target.value = '';
      return;
    }

    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      showToast(
        'error',
        'Ukuran foto melebihi batas maksimal 200 KB. Pilih foto yang lebih ringan.',
        'Ukuran Foto Terlalu Besar'
      );
      e.target.value = '';
      return;
    }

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

    if (canSetInitialStock) {
      setBranchUnitStocks((prev) =>
        activeBranches.every(
          (branch) => Object.keys(prev[branch.id] ?? {}).length === 0
        )
          ? createZeroBranchStock(generated, activeBranches)
          : prev
      );
    }
  }, [activeBranches, canSetInitialStock, showToast]);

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

  const handleVariantBranchUnitStockChange = (
    variantName: string,
    branchId: BranchId,
    rowId: string,
    value: string
  ) => {
    setVariantBranchUnitStocks((prev) => ({
      ...prev,
      [variantName]: {
        ...(prev[variantName] ?? {}),
        [branchId]: {
          ...(prev[variantName]?.[branchId] ?? {}),
          [rowId]: value,
        },
      },
    }));
  };

  const uniqueVariantNames = useMemo(
    () =>
      Array.from(
        new Set(variantRows.map((v) => v.variantName.trim()).filter(Boolean))
      ),
    [variantRows]
  );

  const failValidation = (message: string) => {
    setFormError(message);
    showToast('error', message, 'Data Belum Lengkap');
  };

  const handleSaveProduct = async () => {
    if (isSubmitting) return;

    if (!name.trim()) {
      setNameError('Nama barang wajib diisi.');
      failValidation('Nama barang wajib diisi.');
      nameInputRef.current?.focus();
      return;
    }

    if (hasDuplicateProductName(name)) {
      setNameError(DUPLICATE_PRODUCT_NAME_MESSAGE);
      failValidation(DUPLICATE_PRODUCT_NAME_MESSAGE);
      nameInputRef.current?.focus();
      return;
    }

    if (nameError) setNameError('');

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

    const activeBranchIds = activeBranches.map((b) => b.id);
    const shouldIncludeInitialStock = hasInitialStock && canSetInitialStock;
    const shouldIncludeStock =
      shouldIncludeInitialStock || Boolean(editingProduct);
    let stockByBranch: Record<BranchId, number> = {};
    let variantStockByBranch: Record<string, Record<BranchId, number>> | undefined;
    let variantBaseCost: Record<string, number> | undefined;

    if (section2.hasVariants) {
      const builtVariantNames = Array.from(
        new Set(builtVariants.map((v) => v.variantName.trim()).filter(Boolean))
      );
      const nextVarStocks: Record<string, Record<BranchId, number>> = {};
      const nextVarCosts: Record<string, number> = {};
      const section2BaseCost = computeBaseCostPer1FromSection2(section2);
      const costUnchangedInEdit =
        Boolean(editingProduct) &&
        section2.referenceCost === initial.section2.referenceCost;

      for (const vName of builtVariantNames) {
        const branchMap: Record<BranchId, number> = {};
        for (const branch of activeBranches) {
          branchMap[branch.id] = shouldIncludeStock
            ? computeBranchInitialStockBase(
                branch.id,
                variantBranchUnitStocks[vName] ?? {},
                childRows
              )
            : 0;
        }
        nextVarStocks[vName] = branchMap;

        const existingCost = editingProduct?.variantBaseCost?.[vName];
        if (isPendingCost && !(costUnchangedInEdit && existingCost && existingCost > 0)) {
          nextVarCosts[vName] = 0;
        } else if (costUnchangedInEdit && existingCost !== undefined && existingCost > 0) {
          nextVarCosts[vName] = existingCost;
        } else {
          nextVarCosts[vName] = section2BaseCost;
        }
      }

      variantStockByBranch = nextVarStocks;
      variantBaseCost = nextVarCosts;
      stockByBranch = recomputeTotalStockByBranch(nextVarStocks, activeBranchIds);
    } else {
      for (const branch of activeBranches) {
        stockByBranch[branch.id] = shouldIncludeStock
          ? computeBranchInitialStockBase(branch.id, branchUnitStocks, childRows)
          : 0;
      }
    }

    const defaultMinStock = isBulk
      ? 5000
      : Math.max(10, Math.round(parentConfig.conversionToBase * 0.5));

    const payload: Omit<Product, 'id'> = {
      brand:editingProduct?.brand,
      bundles:editingProduct?.bundles,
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
      variantStockByBranch,
      variantBaseCost,
      minStockBase: editingProduct ? initial.minStockBase : defaultMinStock,
      units: builtUnits,
      variants: section2.hasVariants ? builtVariants : undefined,
      isBestSeller: editingProduct ? initial.isBestSeller : false,
      soldCount: editingProduct ? initial.soldCount : 0,
    };

    setFormError('');
    setIsSubmitting(true);
    try {
      const result = editingProduct
        ? await updateProduct(editingProduct.id, payload, {
            includeInitialStock: shouldIncludeInitialStock,
          })
        : await addProduct(payload);

      if (!result.ok) {
        const errMsg = result.error || 'Gagal menyimpan data barang.';
        setFormError(errMsg);
        if (result.status === 409) {
          const isNameConflict = errMsg.toLowerCase().includes('nama produk');
          if (isNameConflict) {
            setNameError(errMsg);
            nameInputRef.current?.focus();
            showToast('error', errMsg, 'Nama Produk Duplikat');
          } else {
            showToast('error', errMsg, 'Konflik Data Produk');
          }
        } else {
          showToast('error', errMsg, 'Gagal Menyimpan Barang');
        }
        return;
      }

      showToast(
        'success',
        editingProduct
          ? `Perubahan pada "${name.trim()}" berhasil disimpan ke seluruh cabang.`
          : isPendingCost
            ? `Barang "${name.trim()}" tersimpan dengan status Modal Belum Diatur.`
            : `Barang "${name.trim()}" berhasil ditambahkan ke katalog 3 cabang.`,
        editingProduct
          ? 'Barang Berhasil Diperbarui'
          : 'Barang Berhasil Ditambahkan'
      );

      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const eligibleStockRows = useMemo(
    () => childRows.filter((r) => r.conversion >= 1),
    [childRows]
  );

  const stockPreviewMeta = useMemo(() => {
    if (!hasGeneratedUnits || !hasInitialStock || !canSetInitialStock) {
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
  }, [hasGeneratedUnits, hasInitialStock, canSetInitialStock, childRows, section2]);

  return (
    <ModalShell
      title={editingProduct ? 'Edit Data Barang' : 'Tambah Barang Baru'}
      subtitle="Atur identitas, satuan bertingkat, harga modal/jual, dan varian produk"
      icon={<Package className="h-5 w-5" aria-hidden="true" />}
      maxWidthClassName="max-w-4xl"
      bodyClassName="space-y-5"
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-full border border-[#DFE5DC] bg-[#FCFBF8] text-[#435B4D] font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSaveProduct}
            disabled={isSubmitting}
            className="min-h-[46px] px-4 sm:px-6 rounded-full bg-[#1C342C] hover:bg-[#27443A] disabled:opacity-60 disabled:cursor-not-allowed text-[#FCFBF8] font-bold text-xs sm:text-sm cursor-pointer"
          >
            {isSubmitting
              ? 'Menyimpan...'
              : editingProduct
                ? 'Simpan Perubahan'
                : 'Simpan Barang'}
          </button>
        </div>
      }
    >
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
              accept="image/jpeg,image/png,image/webp"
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
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-red-50 hover:text-red-700 text-[#526B65] text-xs font-semibold cursor-pointer"
                >
                  Hapus
                </button>
              )}
            </div>
            <p className="text-[11px] font-medium text-[#6F866C] leading-snug">
              Format: JPG, PNG, WEBP • Maks. 200 KB
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                Nama Barang
              </label>
              <input
                ref={nameInputRef}
                type="text"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                onBlur={handleNameBlur}
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? 'product-name-error' : undefined}
                placeholder="Contoh: Lada Putih Curah / Susu Sachet"
                className={`w-full min-h-[42px] px-3 rounded-xl border bg-[#FCFBF8] text-sm font-semibold text-[#1C342C] ${
                  nameError
                    ? 'border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200'
                    : 'border-[#D4DDD1]'
                }`}
              />
              {nameError && (
                <p
                  id="product-name-error"
                  role="alert"
                  className="mt-1.5 text-xs font-semibold text-red-700 flex items-center gap-1"
                >
                  <AlertTriangle
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{nameError}</span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#435B4D] mb-1">
                  Kategori
                </label>
                <div className="flex items-center gap-1.5">
                  <SelectDropdown<ProductCategory>
                    value={category}
                    onChange={(nextCat) => setCategory(nextCat)}
                    ariaLabel="Pilih kategori barang"
                    variant="surface"
                    size="md"
                    options={categories.map((c) => ({ value: c, label: c }))}
                    className="flex-1 min-w-0"
                    menuClassName="w-full min-w-[200px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuickCategory((prev) => !prev);
                      setQuickCategoryError('');
                    }}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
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
                        className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-semibold text-[#1C342C]"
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
                <SelectDropdown<string>
                  value={supplierId}
                  onChange={(nextSupId) => setSupplierId(nextSupId)}
                  ariaLabel="Pilih supplier utama"
                  placeholder="Tanpa Supplier"
                  variant="surface"
                  size="md"
                  menuAlign="right"
                  options={[
                    { value: '', label: 'Tanpa Supplier' },
                    ...suppliers.map((c) => ({
                      value: c.id,
                      label: c.companyName + " · " + c.salesName,
                    })),
                  ]}
                  className="w-full"
                  menuClassName="w-full min-w-[240px] max-w-[340px]"
                />
              </div>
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

      {/* PANEL OPSIONAL: STOK AWAL GUDANG (MIGRASI BISNIS BERJALAN / SALDO AWAL SUSULAN) */}
      {hasGeneratedUnits && (
        <div className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Boxes className="w-4 h-4 text-[#506F57] shrink-0" />
              <div>
                <p className="text-sm font-bold text-[#1C342C]">
                  {editingProduct
                    ? 'Saldo Awal Susulan per Cabang (Opsional)'
                    : 'Stok Awal per Cabang (Opsional)'}
                </p>
                <p className="text-xs text-[#526B65]">
                  {canSetInitialStock
                    ? 'Default stok = 0. Aktifkan hanya jika barang ini sudah memiliki stok fisik di gudang.'
                    : 'Produk ini sudah memiliki riwayat stok. Penambahan stok dilakukan melalui menu Penerimaan Barang.'}
                </p>
              </div>
            </div>

            {canSetInitialStock && (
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

          {stockPreviewMeta &&
            (section2.hasVariants ? (
              uniqueVariantNames.length === 0 ? (
                <p className="text-xs text-[#526B65] bg-[#FCFBF8] rounded-xl border border-[#DFE5DC] px-3.5 py-2.5">
                  Tambahkan minimal 1 varian di Section 4 terlebih dahulu untuk mengisi stok awal per varian.
                </p>
              ) : (
                <div className="space-y-2 pt-1">
                  {uniqueVariantNames.map((vName) => {
                    const isOpen = openVariantStockName === vName;
                    const vStocks = variantBranchUnitStocks[vName] ?? {};
                    const variantTotalAllBranches = activeBranches.reduce(
                      (sum, b) =>
                        sum +
                        computeBranchInitialStockBase(b.id, vStocks, childRows),
                      0
                    );
                    return (
                      <div
                        key={vName}
                        className="rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenVariantStockName((prev) =>
                              prev === vName ? null : vName
                            )
                          }
                          aria-expanded={isOpen}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#EAF3E7]/50 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-extrabold text-[#1C342C] truncate">
                              {vName}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-bold text-[#506F57] tabular-nums">
                              Total:{' '}
                              {formatStockBaseWithUnits(
                                variantTotalAllBranches,
                                stockPreviewMeta
                              )}
                            </span>
                            <ChevronDown
                              className={`w-4 h-4 text-[#506F57] transition-transform duration-150 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </div>
                        </button>

                        {isOpen && (
                          <div className="p-3 pt-1 border-t border-[#ECEFE9] space-y-2.5 bg-[#F6F5F0]/50">
                            {activeBranches.map((branch) => {
                              const branchTotalBase =
                                computeBranchInitialStockBase(
                                  branch.id,
                                  vStocks,
                                  childRows
                                );
                              return (
                                <div
                                  key={`${vName}-${branch.id}`}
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
                                      <div key={`${vName}-${branch.id}-${row.rowId}`}>
                                        <label className="block text-[11px] font-semibold text-[#526B65] mb-1 truncate">
                                          Jml {row.name}
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          value={
                                            vStocks[branch.id]?.[row.rowId] ??
                                            '0'
                                          }
                                          onChange={(e) =>
                                            handleVariantBranchUnitStockChange(
                                              vName,
                                              branch.id,
                                              row.rowId,
                                              e.target.value
                                            )
                                          }
                                          className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-bold text-[#1C342C] tabular-nums"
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
                    );
                  })}
                </div>
              )
            ) : (
              <div className="space-y-2.5 pt-1">
                {activeBranches.map((branch) => {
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
                              className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-bold text-[#1C342C] tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
        </div>
      )}

      {formError && (
        <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {formError}
        </p>
      )}
    </ModalShell>
  );
}
