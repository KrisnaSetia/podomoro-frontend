import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ImagePlus,
  X,
} from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import { hasDistributorPrefix } from '@/src/components/modal/store-management/CategoryManagerModal';
import { ProductUnitTierEditor } from '@/src/components/store-management/products/ProductUnitTierEditor';
import {
  computeTiers,
  createEmptyBranchStock,
  createSingleDefaultTier,
  stripParensLabel,
  type BranchMultiUnitStock,
  type UnitTierDraft,
} from '@/src/components/store-management/products/productFormHelpers';
import { useStore } from '@/src/context/StoreContext';
import { BRANCHES } from '@/src/data/accounts';
import type { BranchId } from '@/src/types/auth';
import type { Product, ProductCategory, ProductUnit } from '@/src/types/pos';
import {
  decomposeStockToUnits,
  formatRupiah,
  formatStockBaseWithUnits,
  generateEan13Barcode,
} from '@/src/utils/posHelpers';

interface ProductFormModalProps {
  editingProduct: Product | null;
  onClose: () => void;
}

function buildInitialFormState(
  editingProduct: Product | null,
  categories: ProductCategory[],
  defaultSupplierId: string
) {
  if (!editingProduct) {
    const freshTiers = createSingleDefaultTier();
    return {
      isBulk: false,
      useMultiTier: false,
      minStockBase: 40,
      isBestSeller: false,
      soldCount: 0,
      name: '',
      brand: '',
      category: categories[0] ?? 'Sembako',
      supplierId: defaultSupplierId,
      imageUrl: '',
      tiers: freshTiers,
      branchUnitStocks: createEmptyBranchStock(freshTiers),
      bulkBranchKg: { C1: '100', C2: '60', C3: '40' } as Record<BranchId, string>,
    };
  }

  if (editingProduct.isBulk) {
    const kgUnit = editingProduct.units[0];
    const bulkTiers: UnitTierDraft[] = [
      {
        rowId: kgUnit.id,
        name: stripParensLabel(kgUnit.label) || 'KG',
        qtyPerPrev: '1',
        barcode: kgUnit.barcode || editingProduct.barcode,
        costPrice: String(kgUnit.costPrice),
        sellPrice: String(kgUnit.price),
        manualPrice: true,
      },
    ];
    return {
      isBulk: true,
      useMultiTier: false,
      minStockBase: editingProduct.minStockBase,
      isBestSeller: Boolean(editingProduct.isBestSeller),
      soldCount: editingProduct.soldCount ?? 0,
      name: editingProduct.name,
      brand: editingProduct.brand,
      category: editingProduct.category,
      supplierId: editingProduct.supplierId,
      imageUrl: editingProduct.imageUrl ?? '',
      tiers: bulkTiers,
      branchUnitStocks: createEmptyBranchStock(bulkTiers),
      bulkBranchKg: {
        C1: String(Number(((editingProduct.stockByBranch.C1 ?? 0) / 1000).toFixed(2))),
        C2: String(Number(((editingProduct.stockByBranch.C2 ?? 0) / 1000).toFixed(2))),
        C3: String(Number(((editingProduct.stockByBranch.C3 ?? 0) / 1000).toFixed(2))),
      } as Record<BranchId, string>,
    };
  }

  const sortedAsc = [...editingProduct.units].sort(
    (a, b) => a.conversion - b.conversion
  );
  const mappedTiers: UnitTierDraft[] = sortedAsc.map((u, idx) => {
    const prevConv = idx === 0 ? 1 : sortedAsc[idx - 1].conversion;
    const rel =
      idx === 0 ? 1 : Math.max(1, Math.round(u.conversion / prevConv));
    return {
      rowId: u.id,
      name: stripParensLabel(u.label) || u.shortLabel.toUpperCase(),
      qtyPerPrev: String(rel),
      barcode: u.barcode || generateEan13Barcode(),
      costPrice: String(u.costPrice),
      sellPrice: String(u.price),
      manualPrice: idx > 0,
    };
  });

  const decomposedByBranch: BranchMultiUnitStock = {
    C1: {},
    C2: {},
    C3: {},
  };
  for (const b of BRANCHES) {
    const split = decomposeStockToUnits(
      editingProduct.stockByBranch[b.id] ?? 0,
      sortedAsc
    );
    const entry: Record<string, string> = {};
    for (const u of sortedAsc) {
      entry[u.id] = String(split[u.id] ?? 0);
    }
    decomposedByBranch[b.id] = entry;
  }

  return {
    isBulk: false,
    useMultiTier: sortedAsc.length > 1,
    minStockBase: editingProduct.minStockBase,
    isBestSeller: Boolean(editingProduct.isBestSeller),
    soldCount: editingProduct.soldCount ?? 0,
    name: editingProduct.name,
    brand: editingProduct.brand,
    category: editingProduct.category,
    supplierId: editingProduct.supplierId,
    imageUrl: editingProduct.imageUrl ?? '',
    tiers: mappedTiers,
    branchUnitStocks: decomposedByBranch,
    bulkBranchKg: { C1: '100', C2: '60', C3: '40' } as Record<BranchId, string>,
  };
}

export function ProductFormModal({
  editingProduct,
  onClose,
}: ProductFormModalProps) {
  const { categories, suppliers, addCategory, addProduct, updateProduct, showToast } =
    useStore();

  const initial = useMemo(
    () =>
      buildInitialFormState(
        editingProduct,
        categories,
        suppliers[0]?.id ?? 'sup-indofood'
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editingProduct?.id]
  );

  const [editingIsBulk] = useState(initial.isBulk);
  const [useMultiTier, setUseMultiTier] = useState(initial.useMultiTier);
  const [editingMeta] = useState({
    minStockBase: initial.minStockBase,
    isBestSeller: initial.isBestSeller,
    soldCount: initial.soldCount,
  });

  const [name, setName] = useState(initial.name);
  const [brand, setBrand] = useState(initial.brand);
  const [category, setCategory] = useState<ProductCategory>(initial.category);
  const [supplierId, setSupplierId] = useState<string>(initial.supplierId);
  const [imageUrl, setImageUrl] = useState(initial.imageUrl);
  const [tiers, setTiers] = useState<UnitTierDraft[]>(initial.tiers);
  const [branchUnitStocks, setBranchUnitStocks] = useState<BranchMultiUnitStock>(
    initial.branchUnitStocks
  );
  const [bulkBranchKg, setBulkBranchKg] = useState<Record<BranchId, string>>(
    initial.bulkBranchKg
  );
  const [formError, setFormError] = useState('');
  const [showQuickCategory, setShowQuickCategory] = useState(false);
  const [quickCategoryName, setQuickCategoryName] = useState('');
  const [quickCategoryError, setQuickCategoryError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveTiers = useMemo(
    () => (useMultiTier && !editingIsBulk ? tiers : tiers.slice(0, 1)),
    [tiers, useMultiTier, editingIsBulk]
  );

  const computedTiers = useMemo(
    () => computeTiers(effectiveTiers),
    [effectiveTiers]
  );

  const ladderTopToBottom = useMemo(
    () => [...computedTiers].reverse(),
    [computedTiers]
  );

  const previewUnitsForStockFormatter = useMemo<ProductUnit[]>(() => {
    if (editingIsBulk) {
      return [
        {
          id: 'kg',
          label: 'KG (Curah)',
          shortLabel: 'kg',
          conversion: 1000,
          barcode: effectiveTiers[0]?.barcode || '',
          price: Number(effectiveTiers[0]?.sellPrice) || 0,
          costPrice: Number(effectiveTiers[0]?.costPrice) || 0,
        },
      ];
    }

    return computedTiers.map((ct) => ({
      id: ct.tier.rowId,
      label: ct.tier.name.trim() || ct.displayUpper,
      shortLabel: ct.shortLabel,
      conversion: ct.totalConversion,
      barcode: ct.tier.barcode,
      price: ct.effectiveSellPrice,
      costPrice: ct.autoCostPrice,
    }));
  }, [computedTiers, editingIsBulk, effectiveTiers]);

  const getBranchBaseTotal = (branchId: BranchId): number => {
    if (editingIsBulk) {
      const kg = Math.max(0, Number(bulkBranchKg[branchId]) || 0);
      return Math.round(kg * 1000);
    }
    const entry = branchUnitStocks[branchId] ?? {};
    return computedTiers.reduce((sum, ct) => {
      const count = Math.max(0, Math.floor(Number(entry[ct.tier.rowId]) || 0));
      return sum + count * ct.totalConversion;
    }, 0);
  };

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

  const handleToggleMultiTier = (enabled: boolean) => {
    setUseMultiTier(enabled);
    if (enabled && tiers.length < 2) {
      const newRowId = `tier-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setTiers((prev) => [
        prev[0],
        {
          rowId: newRowId,
          name: 'PAK / KG',
          qtyPerPrev: '4',
          barcode: generateEan13Barcode(),
          costPrice: '',
          sellPrice: '',
          manualPrice: false,
        },
      ]);
      setBranchUnitStocks((prev) => ({
        C1: { ...prev.C1, [newRowId]: '0' },
        C2: { ...prev.C2, [newRowId]: '0' },
        C3: { ...prev.C3, [newRowId]: '0' },
      }));
    }
  };

  const handleImageFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUpdateTier = (
    rowId: string,
    field: keyof Omit<UnitTierDraft, 'rowId' | 'manualPrice'>,
    value: string
  ) => {
    setTiers((prev) =>
      prev.map((t, idx) => {
        if (t.rowId !== rowId) return t;
        if (field === 'sellPrice' && idx > 0) {
          return { ...t, sellPrice: value, manualPrice: value.trim() !== '' };
        }
        return { ...t, [field]: value };
      })
    );
  };

  const handleApplyRecommendedPrice = (rowId: string, recommended: number) => {
    setTiers((prev) =>
      prev.map((t) =>
        t.rowId === rowId
          ? { ...t, sellPrice: String(recommended), manualPrice: false }
          : t
      )
    );
  };

  const handleAddLadderRungUpward = () => {
    const newRowId = `tier-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const suggestedName =
      tiers.length === 1
        ? 'PAK'
        : tiers.length === 2
        ? 'DUS'
        : tiers.length === 3
        ? 'BALL'
        : 'KARUNG';
    const suggestedQty =
      tiers.length === 1 ? '4' : tiers.length === 2 ? '12' : '5';

    setTiers((prev) => [
      ...prev,
      {
        rowId: newRowId,
        name: suggestedName,
        qtyPerPrev: suggestedQty,
        barcode: generateEan13Barcode(),
        costPrice: '',
        sellPrice: '',
        manualPrice: false,
      },
    ]);
    setBranchUnitStocks((prev) => ({
      C1: { ...prev.C1, [newRowId]: '0' },
      C2: { ...prev.C2, [newRowId]: '0' },
      C3: { ...prev.C3, [newRowId]: '0' },
    }));
  };

  const handleRemoveTier = (rowId: string) => {
    if (tiers.length <= 1) return;
    setTiers((prev) => prev.filter((t) => t.rowId !== rowId));
    setBranchUnitStocks((prev) => {
      const next: BranchMultiUnitStock = {
        C1: { ...prev.C1 },
        C2: { ...prev.C2 },
        C3: { ...prev.C3 },
      };
      delete next.C1[rowId];
      delete next.C2[rowId];
      delete next.C3[rowId];
      return next;
    });
  };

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
    if (!name.trim() || !brand.trim()) {
      failValidation('Nama barang dan merek wajib diisi.');
      return;
    }

    const baseHppNum = Number(effectiveTiers[0]?.costPrice);
    const basePriceNum = Number(effectiveTiers[0]?.sellPrice);
    if (!baseHppNum || baseHppNum <= 0 || !basePriceNum || basePriceNum <= 0) {
      failValidation(
        'HPP Modal dan Harga Jual pada Tangga 1 (Satuan Dasar) wajib diisi lebih dari 0.'
      );
      return;
    }
    if (basePriceNum < baseHppNum) {
      failValidation(
        'Harga Jual satuan dasar tidak boleh lebih rendah dari HPP Modal.'
      );
      return;
    }

    const seenBarcodes = new Set<string>();
    const usedIds = new Set<string>();
    const builtUnits: ProductUnit[] = [];

    if (editingIsBulk) {
      const bc = effectiveTiers[0].barcode.trim() || generateEan13Barcode();
      builtUnits.push({
        id: 'kg',
        label: 'KG (Curah)',
        shortLabel: 'kg',
        conversion: 1000,
        barcode: bc,
        price: Math.round(basePriceNum),
        costPrice: Math.round(baseHppNum),
      });
    } else {
      for (let i = 0; i < computedTiers.length; i++) {
        const ct = computedTiers[i];
        const rawLabel = ct.tier.name.trim();
        if (!rawLabel) {
          failValidation(`Nama satuan pada Tangga ${i + 1} wajib diisi.`);
          return;
        }
        if (i > 0) {
          const qtyRel = Number(ct.tier.qtyPerPrev);
          if (!qtyRel || qtyRel < 2) {
            failValidation(
              `Kelipatan pada Tangga ${i + 1} (${rawLabel}) minimal 2.`
            );
            return;
          }
        }
        const sellNum = ct.effectiveSellPrice;
        if (!sellNum || sellNum <= 0) {
          failValidation(
            `Harga jual pada Tangga ${i + 1} (${rawLabel}) wajib diisi lebih dari 0.`
          );
          return;
        }
        if (sellNum < ct.autoCostPrice) {
          failValidation(
            `Harga jual ${rawLabel} (${formatRupiah(sellNum)}) lebih rendah dari modal otomatis (${formatRupiah(ct.autoCostPrice)}).`
          );
          return;
        }

        const unitBarcode = ct.tier.barcode.trim() || generateEan13Barcode();
        const normBc = unitBarcode.toLowerCase();
        if (seenBarcodes.has(normBc)) {
          failValidation(
            `Barcode "${unitBarcode}" dipakai ganda di lebih dari satu satuan. Setiap satuan wajib memiliki barcode berbeda.`
          );
          return;
        }
        seenBarcodes.add(normBc);

        let unitId = ct.shortLabel.replace(/[^a-z0-9]+/g, '-');
        if (!unitId || usedIds.has(unitId)) {
          unitId = `unit-${i + 1}`;
        }
        usedIds.add(unitId);

        const formattedLabel =
          i === 0
            ? rawLabel.toUpperCase()
            : `${rawLabel.toUpperCase()} (${ct.qtyPerPrevNum} ${computedTiers[i - 1].displayUpper})`;

        builtUnits.push({
          id: unitId,
          label: formattedLabel,
          shortLabel: ct.shortLabel,
          conversion: ct.totalConversion,
          barcode: unitBarcode,
          price: Math.round(sellNum),
          costPrice: ct.autoCostPrice,
        });
      }
    }

    const payload: Omit<Product, 'id'> = {
      barcode: builtUnits[0].barcode,
      name: name.trim(),
      brand: brand.trim(),
      category,
      supplierId,
      imageUrl: imageUrl.trim() || undefined,
      isBulk: editingIsBulk,
      stockByBranch: {
        C1: getBranchBaseTotal('C1'),
        C2: getBranchBaseTotal('C2'),
        C3: getBranchBaseTotal('C3'),
      },
      minStockBase: editingProduct ? editingMeta.minStockBase : 40,
      units: builtUnits,
      isBestSeller: editingProduct ? editingMeta.isBestSeller : false,
      soldCount: editingProduct ? editingMeta.soldCount : 0,
    };

    if (editingProduct) {
      updateProduct(editingProduct.id, payload);
      showToast(
        'success',
        `Perubahan pada "${name.trim()}" berhasil disimpan ke seluruh cabang.`,
        'Barang Berhasil Diperbarui'
      );
    } else {
      addProduct(payload);
      showToast(
        'success',
        `Barang "${name.trim()}" berhasil ditambahkan ke katalog 3 cabang.`,
        'Barang Berhasil Ditambahkan'
      );
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[860px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_56px_-16px_rgba(28,52,44,0.32)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#1C342C]">
              {editingProduct ? 'Edit Data Barang' : 'Tambah Barang Baru'}
            </h2>
            <p className="text-xs text-[#526B65]">
              Atur info dasar, satuan tunggal atau tangga konversi tarik ke atas, barcode per satuan, dan stok 3 cabang
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[74vh] overflow-y-auto">
          {/* Optional Photo Upload & Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-[190px_1fr] gap-5">
            <div className="rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 flex flex-col items-center justify-center text-center gap-2.5">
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
                  className="min-h-[38px] px-3 rounded-lg border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#506F57]" />
                  <span>{imageUrl ? 'Ganti Foto' : 'Pilih Foto'}</span>
                </button>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="min-h-[38px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FFFFFF] hover:bg-red-50 hover:text-red-700 text-[#526B65] text-xs font-semibold cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#6F866C] leading-snug">
                Opsional: Kosongkan jika belum ada foto
              </p>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#435B4D] mb-1">
                    Nama Barang
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Gula Pasir Lokal / Indomie Goreng"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#435B4D] mb-1">
                    Merek
                  </label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Contoh: Gulaku / Indofood"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
                  />
                </div>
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
                      className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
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
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                        showQuickCategory
                          ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                          : 'border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C]'
                      }`}
                    >
                      + Baru
                    </button>
                  </div>

                  {showQuickCategory && (
                    <div className="mt-2 p-2.5 rounded-xl bg-[#F6F5F0] border border-[#A9CD9E] space-y-2">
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
                          className="flex-1 min-w-0 min-h-[38px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-xs font-semibold text-[#1C342C]"
                        />
                        <button
                          type="button"
                          onClick={handleQuickAddCategory}
                          className="min-h-[38px] px-3 rounded-lg bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-xs font-bold cursor-pointer shrink-0"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowQuickCategory(false);
                            setQuickCategoryName('');
                            setQuickCategoryError('');
                          }}
                          className="min-h-[38px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FFFFFF] text-[#526B65] text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Batal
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
                            Peringatan: Awalan PT / CV / UD terlihat seperti nama distributor, bukan kategori produk.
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
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.companyName}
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
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-xs text-[#1C342C]"
                />
              </div>
            </div>
          </div>

          <ProductUnitTierEditor
            editingIsBulk={editingIsBulk}
            useMultiTier={useMultiTier}
            ladderTopToBottom={ladderTopToBottom}
            onToggleMultiTier={handleToggleMultiTier}
            onAddLadderRungUpward={handleAddLadderRungUpward}
            onUpdateTier={handleUpdateTier}
            onApplyRecommendedPrice={handleApplyRecommendedPrice}
            onRemoveTier={handleRemoveTier}
          />

          {/* Stok Awal 3 Cabang */}
          <div className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#506F57]" />
              <p className="text-sm font-bold text-[#1C342C]">
                Stok di 3 Cabang
              </p>
            </div>

            {editingIsBulk ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {BRANCHES.map((branch) => (
                  <div
                    key={branch.id}
                    className="rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] p-3"
                  >
                    <label className="block text-xs font-bold text-[#435B4D] mb-1">
                      {branch.name} (KG)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={bulkBranchKg[branch.id]}
                      onChange={(e) =>
                        setBulkBranchKg((prev) => ({
                          ...prev,
                          [branch.id]: e.target.value,
                        }))
                      }
                      className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-bold text-[#1C342C] tabular-nums"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2.5">
                {BRANCHES.map((branch) => {
                  const branchTotalBase = getBranchBaseTotal(branch.id);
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
                          {formatStockBaseWithUnits(branchTotalBase, {
                            isBulk: false,
                            units: previewUnitsForStockFormatter,
                          })}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {ladderTopToBottom.map((ct) => (
                          <div key={`${branch.id}-${ct.tier.rowId}`}>
                            <label className="block text-[11px] font-semibold text-[#526B65] mb-1 truncate">
                              Jml {ct.displayUpper}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={
                                branchUnitStocks[branch.id]?.[ct.tier.rowId] ??
                                '0'
                              }
                              onChange={(e) =>
                                handleBranchUnitStockChange(
                                  branch.id,
                                  ct.tier.rowId,
                                  e.target.value
                                )
                              }
                              className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-bold text-[#1C342C] tabular-nums"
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
            {editingProduct ? 'Simpan Perubahan' : 'Simpan Barang Baru'}
          </button>
        </div>
      </div>
    </div>
  );
}
