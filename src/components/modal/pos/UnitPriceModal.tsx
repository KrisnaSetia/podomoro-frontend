import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Minus,
  Package,
  Plus,
  Scale,
  Tags,
  X,
} from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import type { BranchId } from '@/src/types/auth';
import type { CartItem, Product } from '@/src/types/pos';
import {
  calculateBulkWeightPrice,
  evaluateNegotiatedPrice,
  formatMultiUnitStock,
  formatRupiah,
  formatWeightKg,
  getBulkKgPricing,
  getEffectiveVariantPrice,
  getSellableUnits,
} from '@/src/utils/posHelpers';

interface UnitPriceModalProps {
  activeBranchId: BranchId;
  product: Product;
  isOnline: boolean;
  alreadyInCartBase: number;
  editingItem?: CartItem;
  onClose: () => void;
  onConfirmAdd: (item: Omit<CartItem, 'id'>) => void;
}

export function UnitPriceModal({
  activeBranchId,
  product,
  isOnline,
  alreadyInCartBase,
  editingItem,
  onClose,
  onConfirmAdd,
}: UnitPriceModalProps) {
  const branchStock = product.stockByBranch[activeBranchId] ?? 0;
  const isPendingCost = product.costStatus === 'pending';

  const variantNames = product.hasVariants
    ? Array.from(
        new Set((product.variants ?? []).map((v) => v.variantName).filter(Boolean))
      )
    : [];
  const [selectedVariantName, setSelectedVariantName] = useState<string>(
    editingItem?.variantName ?? variantNames[0] ?? ''
  );

  const sellableUnits = getSellableUnits(product);
  const initialUnitId =
    editingItem &&
    !editingItem.isBulk &&
    sellableUnits.some((u) => u.id === editingItem.unitId)
      ? editingItem.unitId
      : sellableUnits[0]?.id ?? product.units[0].id;
  const [selectedUnitId, setSelectedUnitId] = useState<string>(initialUnitId);
  const [qty, setQty] = useState<number>(
    editingItem && !editingItem.isBulk ? Math.max(1, Math.round(editingItem.qty)) : 1
  );

  // Bulk weighable state: supports 'unit' (satuan jadi dari Section 3), 'weight', and 'rupiah'
  const [bulkMode, setBulkMode] = useState<'unit' | 'weight' | 'rupiah'>(
    product.isBulk
      ? editingItem
        ? editingItem.isBulk
          ? 'weight'
          : 'unit'
        : sellableUnits.length > 0
        ? 'unit'
        : 'weight'
      : 'weight'
  );
  const [weightKgStr, setWeightKgStr] = useState<string>(
    editingItem?.isBulk ? String(editingItem.qty) : '1'
  );
  const [perRpStr, setPerRpStr] = useState<string>('10000');

  // Negotiated / SEADANYA price input (always total Rp for selected qty / weight)
  const [seadanyaInput, setSeadanyaInput] = useState<string>(
    editingItem?.isNegotiated
      ? String(Math.round(editingItem.qty * editingItem.unitPrice))
      : ''
  );

  const selectedUnit =
    sellableUnits.find((u) => u.id === selectedUnitId) ??
    sellableUnits[0] ??
    product.units[0];

  const selectedVariantRow =
    product.hasVariants && selectedVariantName
      ? product.variants?.find(
          (v) =>
            v.variantName.toLowerCase() === selectedVariantName.toLowerCase() &&
            v.unitId === selectedUnit.id
        )
      : undefined;

  const effectiveUnitPrice = selectedVariantName
    ? getEffectiveVariantPrice(product, selectedUnit.id, selectedVariantName)
    : selectedUnit.price;

  // Bulk math (FR-POS-04) — NEVER exposed on POS UI!
  const { pricePerKg: bulkPricePerKg, costPerKg: bulkCostPerKg } =
    getBulkKgPricing(product);

  const isWeighingBulkMode = product.isBulk && bulkMode !== 'unit';
  const parsedWeightKg =
    bulkMode === 'weight'
      ? Math.max(0, Number(weightKgStr.replace(',', '.')) || 0)
      : bulkPricePerKg > 0
      ? Number(((Number(perRpStr) || 0) / bulkPricePerKg).toFixed(3))
      : 0;

  // Standard vs Negotiated price evaluation (HPP is NEVER shown on POS!)
  // SEADANYA is always total price for the selected qty / weight, and must be strictly > total HPP.
  const referenceStandardPrice = isWeighingBulkMode
    ? bulkMode === 'rupiah'
      ? Number(perRpStr) || 0
      : calculateBulkWeightPrice(parsedWeightKg, bulkPricePerKg)
    : Math.round(effectiveUnitPrice * qty);

  const referenceInternalCost = isWeighingBulkMode
    ? parsedWeightKg * bulkCostPerKg
    : selectedUnit.costPrice * qty;

  const parsedSeadanya =
    isPendingCost || seadanyaInput.trim() === ''
      ? null
      : Number(seadanyaInput.replace(/\D/g, ''));

  const negotiatedEval = evaluateNegotiatedPrice(
    parsedSeadanya,
    referenceStandardPrice,
    referenceInternalCost,
    isPendingCost
  );

  // Stock check for active branch (FR-POS-03: Online blocks, Offline allows with warning)
  const maxAvailableKg = product.isBulk ? branchStock / 1000 : 0;
  const neededBaseUnits = isWeighingBulkMode
    ? Math.round(parsedWeightKg * 1000)
    : Math.round(selectedUnit.conversion * qty);

  const exceedsStock = alreadyInCartBase + neededBaseUnits > branchStock;
  const blockedByStock = isOnline && exceedsStock;

  const finalLineTotal =
    parsedSeadanya !== null && parsedSeadanya > 0
      ? parsedSeadanya
      : referenceStandardPrice;

  const isDisabled =
    blockedByStock ||
    negotiatedEval.status === 'blocked' ||
    (isWeighingBulkMode ? parsedWeightKg <= 0 : qty <= 0) ||
    finalLineTotal <= 0;

  const handleConfirm = () => {
    if (isDisabled) return;

    const itemDisplayName = selectedVariantName
      ? `${product.name} - ${selectedVariantName}`
      : product.name;

    const isNegotiated = parsedSeadanya !== null && parsedSeadanya > 0;

    if (isWeighingBulkMode) {
      const effectiveTotal = isNegotiated
        ? parsedSeadanya
        : referenceStandardPrice;

      const effectiveUnitPricePerKg =
        parsedWeightKg > 0
          ? effectiveTotal / parsedWeightKg
          : bulkPricePerKg;

      onConfirmAdd({
        productId: product.id,
        name: itemDisplayName,
        unitId: 'kg',
        unitLabel: 'KG',
        variantId: selectedVariantRow?.id,
        variantName: selectedVariantName || undefined,
        qty: parsedWeightKg,
        unitPrice: effectiveUnitPricePerKg,
        standardUnitPrice: bulkPricePerKg,
        internalUnitCost: bulkCostPerKg,
        baseUnitsPerQty: 1000,
        isBulk: true,
        isPendingCost,
        isNegotiated,
        negotiatedPackQty: isNegotiated ? parsedWeightKg : undefined,
        negotiatedPackPrice: isNegotiated ? effectiveTotal : undefined,
        offlineStockExceeded: !isOnline && exceedsStock,
      });
      return;
    }

    const effectivePrice =
      isNegotiated && qty > 0 ? parsedSeadanya / qty : effectiveUnitPrice;

    onConfirmAdd({
      productId: product.id,
      name: itemDisplayName,
      unitId: selectedUnit.id,
      unitLabel: selectedUnit.label,
      variantId: selectedVariantRow?.id,
      variantName: selectedVariantName || undefined,
      qty,
      unitPrice: effectivePrice,
      standardUnitPrice: effectiveUnitPrice,
      internalUnitCost: selectedUnit.costPrice,
      baseUnitsPerQty: selectedUnit.conversion,
      isPendingCost,
      isNegotiated,
      negotiatedPackQty: isNegotiated ? qty : undefined,
      negotiatedPackPrice: isNegotiated ? parsedSeadanya : undefined,
      offlineStockExceeded: !isOnline && exceedsStock,
    });
  };

  const seadanyaBorderClass =
    negotiatedEval.status === 'safe_high'
      ? 'border-emerald-600 bg-emerald-50/50 focus:border-emerald-600 focus:ring-emerald-500/25'
      : negotiatedEval.status === 'safe_warn'
      ? 'border-amber-500 bg-amber-50/60 focus:border-amber-500 focus:ring-amber-500/25'
      : negotiatedEval.status === 'blocked'
      ? 'border-red-500 bg-red-50/60 focus:border-red-500 focus:ring-red-500/25'
      : 'border-[#D4DDD1] bg-[#FFFFFF] focus:border-[#506F57] focus:ring-[#84AF78]/35';

  const renderUnitGrid = () => (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-bold text-[#435B4D] mb-2">Pilih Satuan</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {sellableUnits.map((unit) => {
            const unitPriceForVariant = selectedVariantName
              ? getEffectiveVariantPrice(product, unit.id, selectedVariantName)
              : unit.price;
            if (unitPriceForVariant <= 0) return null;

            const variantMatch = selectedVariantName
              ? product.variants?.find(
                  (v) =>
                    v.variantName.toLowerCase() ===
                      selectedVariantName.toLowerCase() && v.unitId === unit.id
                )
              : undefined;
            const displayBarcode = variantMatch?.barcode || unit.barcode;

            const isSelected = selectedUnitId === unit.id;
            const maxUnits = Math.floor(branchStock / unit.conversion);
            const disabledUnit = isOnline && maxUnits <= 0;

            return (
              <button
                key={unit.id}
                type="button"
                disabled={disabledUnit}
                onClick={() => {
                  setSelectedUnitId(unit.id);
                  setSeadanyaInput('');
                }}
                className={`min-h-[76px] p-3 rounded-xl border text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
                  disabledUnit
                    ? 'bg-[#ECEEE9] border-[#D6DDD7] opacity-55 cursor-not-allowed'
                    : isSelected
                    ? 'bg-[#EAF3E7] border-[#506F57] ring-1 ring-[#506F57] cursor-pointer'
                    : 'bg-[#F6F5F0] border-[#DFE5DC] hover:bg-[#EAF3E7]/60 cursor-pointer'
                }`}
              >
                <span className="block text-xs font-bold text-[#1C342C]">
                  {unit.label}
                </span>
                <span className="block mt-1 text-sm font-extrabold text-[#506F57] tabular-nums">
                  {formatRupiah(unitPriceForVariant)}
                </span>
                {displayBarcode && (
                  <span className="block mt-1 font-mono text-[10px] text-[#6F866C] truncate">
                    {displayBarcode}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quantity Selector */}
      <div className="flex items-center justify-between bg-[#F6F5F0] border border-[#DFE5DC] rounded-xl px-4 py-2.5">
        <span className="text-sm font-semibold text-[#1C342C]">
          Jumlah ({selectedUnit.shortLabel})
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setQty((prev) => Math.max(1, prev - 1));
              setSeadanyaInput('');
            }}
            className="w-11 h-11 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] hover:bg-[#EAF3E7] text-[#1C342C] flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <input
            type="number"
            min="1"
            value={qty}
            onChange={(e) => {
              setQty(Math.max(1, Number(e.target.value) || 1));
              setSeadanyaInput('');
            }}
            className="w-16 h-11 text-center rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-base font-bold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#506F57]"
          />
          <button
            type="button"
            onClick={() => {
              setQty((prev) => prev + 1);
              setSeadanyaInput('');
            }}
            className="w-11 h-11 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] hover:bg-[#EAF3E7] text-[#1C342C] flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unit-modal-title"
    >
      <div className="w-full max-w-[520px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.28)] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#FCFBF8] border-b border-[#DFE5DC] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <ProductThumbnail
              imageUrl={product.imageUrl}
              name={product.name}
              size="md"
            />
            <div className="min-w-0">
              <h2
                id="unit-modal-title"
                className="text-lg font-bold text-[#1C342C] leading-snug truncate"
              >
                {product.name}
              </h2>
              <p className="text-xs font-medium text-[#526B65] mt-0.5">
                Stok tersedia:{' '}
                <span className="font-bold text-[#1C342C]">
                  {formatMultiUnitStock(product, activeBranchId)}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] hover:text-[#1C342C] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[72vh] overflow-y-auto">
          {/* VARIANT SELECTOR (when product has variants) */}
          {variantNames.length > 0 && (
            <div>
              <p className="text-xs font-bold text-[#435B4D] mb-2 inline-flex items-center gap-1.5">
                <Tags className="w-3.5 h-3.5 text-[#506F57]" />
                <span>Pilih Varian</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {variantNames.map((vName) => {
                  const active = selectedVariantName === vName;
                  return (
                    <button
                      key={vName}
                      type="button"
                      onClick={() => {
                        setSelectedVariantName(vName);
                        setSeadanyaInput('');
                      }}
                      className={`min-h-[40px] px-4 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                          : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7]'
                      }`}
                    >
                      {vName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {product.isBulk ? (
            /* BULK / WEIGHABLE UI: Satuan Jadi + Timbang Berat + Per Nominal Rp */
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EFEFE8] border border-[#DFE5DC]">
                <button
                  type="button"
                  onClick={() => {
                    setBulkMode('unit');
                    setSeadanyaInput('');
                  }}
                  className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    bulkMode === 'unit'
                      ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
                      : 'text-[#435B4D] hover:text-[#1C342C]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Satuan Jadi</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBulkMode('weight');
                    setSeadanyaInput('');
                  }}
                  className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    bulkMode === 'weight'
                      ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
                      : 'text-[#435B4D] hover:text-[#1C342C]'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>Berat (kg)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBulkMode('rupiah');
                    setSeadanyaInput('');
                  }}
                  className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    bulkMode === 'rupiah'
                      ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
                      : 'text-[#435B4D] hover:text-[#1C342C]'
                  }`}
                >
                  <span>Nominal (Rp)</span>
                </button>
              </div>

              {bulkMode === 'unit' ? (
                renderUnitGrid()
              ) : bulkMode === 'weight' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { label: '¼ kg', value: '0.25' },
                      { label: '½ kg', value: '0.5' },
                      { label: '1 kg', value: '1' },
                    ].map((preset) => {
                      const presetPrice = calculateBulkWeightPrice(
                        Number(preset.value),
                        bulkPricePerKg
                      );
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setWeightKgStr(preset.value);
                            setSeadanyaInput('');
                          }}
                          className={`min-h-[52px] rounded-xl border font-bold text-sm transition-colors cursor-pointer ${
                            weightKgStr === preset.value
                              ? 'bg-[#EAF3E7] border-[#506F57] text-[#1C342C]'
                              : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7]'
                          }`}
                        >
                          <span className="block">{preset.label}</span>
                          <span className="block text-[11px] font-medium text-[#506F57] tabular-nums">
                            {formatRupiah(presetPrice)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#6F866C]">
                    Harga paket ¼ kg dan ½ kg otomatis dibulatkan ke atas ke kelipatan Rp 50.
                  </p>

                  <div>
                    <label
                      htmlFor="bulk-weight-input"
                      className="block text-xs font-semibold text-[#435B4D] mb-1.5"
                    >
                      Input Berat Desimal (kg) · Patokan{' '}
                      {formatRupiah(bulkPricePerKg)}/kg
                    </label>
                    <input
                      id="bulk-weight-input"
                      type="number"
                      min="0.05"
                      step="0.05"
                      max={isOnline ? maxAvailableKg : undefined}
                      value={weightKgStr}
                      onChange={(e) => {
                        setWeightKgStr(e.target.value);
                        setSeadanyaInput('');
                      }}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-[#1C342C] text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-4 gap-2">
                    {[5000, 10000, 20000, 50000].map((rp) => (
                      <button
                        key={rp}
                        type="button"
                        onClick={() => {
                          setPerRpStr(String(rp));
                          setSeadanyaInput('');
                        }}
                        className={`min-h-[44px] rounded-xl border text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                          Number(perRpStr) === rp
                            ? 'bg-[#EAF3E7] border-[#506F57] text-[#1C342C]'
                            : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7]'
                        }`}
                      >
                        {formatRupiah(rp)}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label
                      htmlFor="bulk-rp-input"
                      className="block text-xs font-semibold text-[#435B4D] mb-1.5"
                    >
                      Nominal Beli (Rp)
                    </label>
                    <input
                      id="bulk-rp-input"
                      type="number"
                      min="500"
                      step="500"
                      value={perRpStr}
                      onChange={(e) => {
                        setPerRpStr(e.target.value);
                        setSeadanyaInput('');
                      }}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-[#1C342C] text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                    />
                    <p className="mt-1.5 text-xs font-medium text-[#506F57] tabular-nums">
                      Berat timbangan (3 desimal):{' '}
                      <span className="font-bold text-[#1C342C]">
                        {parsedWeightKg.toFixed(3).replace('.', ',')} kg
                      </span>{' '}
                      ({Math.round(parsedWeightKg * 1000).toLocaleString('id-ID')}{' '}
                      gram)
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            renderUnitGrid()
          )}

          {/* SEADANYA / HARGA KESEPAKATAN (FR-POS-05) */}
          <div className="pt-4 border-t border-[#E8ECE5]">
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="seadanya-price"
                className="text-xs font-bold text-[#1C342C] inline-flex items-center gap-1.5"
              >
                {isPendingCost && (
                  <Lock className="w-3.5 h-3.5 text-amber-700" />
                )}
                <span>SEADANYA (HARGA TOTAL)</span>
              </label>
              <span className="text-xs font-medium text-[#526B65] tabular-nums">
                Patokan: {formatRupiah(referenceStandardPrice)}
              </span>
            </div>

            {isPendingCost ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900 flex items-start gap-2">
                <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Harga Nego dikunci karena Harga Modal barang ini belum diatur Admin. Transaksi tetap dapat diproses menggunakan harga patokan.
                </span>
              </div>
            ) : (
              <>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#526B65]">
                    Rp
                  </span>
                  <input
                    id="seadanya-price"
                    type="text"
                    inputMode="numeric"
                    value={seadanyaInput}
                    onChange={(e) =>
                      setSeadanyaInput(e.target.value.replace(/[^\d]/g, ''))
                    }
                    placeholder="Biarkan kosong untuk harga patokan"
                    className={`w-full min-h-[46px] pl-11 pr-4 rounded-xl border-2 text-base font-bold text-[#1C342C] placeholder:text-sm placeholder:font-normal placeholder:text-[#6F866C]/70 tabular-nums focus:outline-none focus:ring-2 transition-colors ${seadanyaBorderClass}`}
                  />
                </div>

                {negotiatedEval.status !== 'idle' && (
                  <div
                    className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${
                      negotiatedEval.status === 'safe_high'
                        ? 'text-emerald-700'
                        : negotiatedEval.status === 'safe_warn'
                        ? 'text-amber-700'
                        : 'text-red-700'
                    }`}
                  >
                    {negotiatedEval.status === 'blocked' ? (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    )}
                    <span>{negotiatedEval.message}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {exceedsStock &&
            (isOnline ? (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Jumlah melebihi stok cabang saat ini. Tidak dapat ditambahkan saat mode Online.
                </span>
              </div>
            ) : (
              <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs font-semibold text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>
                  Mode Offline: Jumlah melebihi stok tercatat di cabang. Transaksi tetap diizinkan dan akan dicatat ke Daftar Tinjauan Admin.
                </span>
              </div>
            ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#526B65]">
              Subtotal Item{' '}
              {isWeighingBulkMode ? `(${formatWeightKg(parsedWeightKg)})` : ''}
            </p>
            <p className="text-lg font-extrabold text-[#1C342C] tabular-nums">
              {formatRupiah(finalLineTotal)}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-4 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EFEFE8] text-[#435B4D] font-semibold text-sm cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isDisabled}
              onClick={handleConfirm}
              className={`min-h-[46px] px-6 rounded-xl font-bold text-sm transition-colors ${
                isDisabled
                  ? 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
                  : 'bg-[#506F57] hover:bg-[#435B4D] active:bg-[#1C342C] text-[#FCFBF8] cursor-pointer'
              }`}
            >
              {editingItem ? 'Update Barang' : 'Masukkan Keranjang'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
