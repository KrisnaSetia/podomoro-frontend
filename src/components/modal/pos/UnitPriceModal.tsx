import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Lock,
  Minus,
  Package,
  Plus,
  Scale,
  Tags,
} from 'lucide-react';
import { ModalShell } from '@/src/components/ModalShell';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import { useSettings } from '@/src/context/SettingsContext';
import type { BranchId } from '@/src/types/auth';
import type {
  CartItem,
  CartItemTransferRequest,
  Product,
} from '@/src/types/pos';
import {
  calculateBulkWeightPrice,
  evaluateNegotiatedPrice,
  formatMultiUnitStock,
  formatRupiah,
  formatStockBaseWithUnits,
  formatWeightKg,
  getBulkKgPricing,
  getEffectiveBaseCostForVariant,
  getEffectiveUnitCostForVariant,
  getEffectiveVariantPrice,
  getSellableUnits,
  getVariantStockAtBranch,
  isVariantPendingCost,
} from '@/src/utils/posHelpers';

interface UnitPriceModalProps {
  activeBranchId: BranchId;
  product: Product;
  isOnline: boolean;
  getAlreadyInCartBase: (variantName?: string) => number;
  editingItem?: CartItem;
  onClose: () => void;
  onConfirmAdd: (item: Omit<CartItem, 'id'>) => void;
}

export function UnitPriceModal({
  activeBranchId,
  product,
  isOnline,
  getAlreadyInCartBase,
  editingItem,
  onClose,
  onConfirmAdd,
}: UnitPriceModalProps) {
  const { activeBranches, getBranchInfo } = useSettings();

  const variantNames = product.hasVariants
    ? Array.from(
        new Set((product.variants ?? []).map((v) => v.variantName).filter(Boolean))
      )
    : [];
  const [selectedVariantName, setSelectedVariantName] = useState<string>(
    editingItem?.variantName ?? variantNames[0] ?? ''
  );

  const branchStock = selectedVariantName
    ? getVariantStockAtBranch(product, selectedVariantName, activeBranchId)
    : product.stockByBranch[activeBranchId] ?? 0;
  const alreadyInCartBase = getAlreadyInCartBase(
    selectedVariantName || undefined
  );
  const isPendingCost = selectedVariantName
    ? isVariantPendingCost(product, selectedVariantName)
    : product.costStatus === 'pending';

  const sellableUnits = getSellableUnits(product);
  const initialVariantName = editingItem?.variantName ?? variantNames[0] ?? '';
  const findFirstUnitIdForVariant = (vName: string) => {
    if (!product.hasVariants || !vName) {
      return sellableUnits[0]?.id ?? product.units[0].id;
    }
    const matchedUnit = sellableUnits.find((u) =>
      product.variants?.some(
        (v) =>
          v.variantName.toLowerCase() === vName.toLowerCase() &&
          v.unitId === u.id
      )
    );
    return matchedUnit?.id ?? sellableUnits[0]?.id ?? product.units[0].id;
  };
  const initialUnitId =
    editingItem &&
    !editingItem.isBulk &&
    sellableUnits.some((u) => u.id === editingItem.unitId)
      ? editingItem.unitId
      : findFirstUnitIdForVariant(initialVariantName);
  const [selectedUnitId, setSelectedUnitId] = useState<string>(initialUnitId);
  const [qtyInput, setQtyInput] = useState<string>(
    String(
      editingItem && !editingItem.isBulk
        ? Math.max(1, Math.round(editingItem.qty))
        : 1
    )
  );
  const qty = Math.max(0, Number(qtyInput) || 0);

  // Bulk weighable state: supports 'unit' (satuan jadi dari Section 3), 'weight', and 'rupiah'
  const [bulkMode, setBulkMode] = useState<'unit' | 'weight' | 'rupiah'>(
    product.isBulk
      ? editingItem
        ? editingItem.isBulk
          ? editingItem.nominalAmount
            ? 'rupiah'
            : 'weight'
          : 'unit'
        : sellableUnits.length > 0
        ? 'unit'
        : 'weight'
      : 'weight'
  );
  const [weightKgStr, setWeightKgStr] = useState<string>(
    editingItem?.isBulk ? String(editingItem.qty) : '1'
  );
  const [perRpStr, setPerRpStr] = useState<string>(
    editingItem?.nominalAmount
      ? String(Math.round(editingItem.nominalAmount))
      : '10000'
  );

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
  const { pricePerKg: bulkPricePerKg, costPerKg: defaultBulkCostPerKg } =
    getBulkKgPricing(product);
  const bulkCostPerKg = selectedVariantName
    ? getEffectiveBaseCostForVariant(product, selectedVariantName) * 1000
    : defaultBulkCostPerKg;
  const selectedUnitInternalCost = selectedVariantName
    ? getEffectiveUnitCostForVariant(product, selectedUnit, selectedVariantName)
    : selectedUnit.costPrice;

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
    : selectedUnitInternalCost * qty;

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

  const [selectedTransferBranchId, setSelectedTransferBranchId] =
    useState<BranchId | null>(
      editingItem?.transferRequest?.fromBranchId ?? null
    );
  const [transferQtyInput, setTransferQtyInput] = useState<string>(
    editingItem?.transferRequest
      ? String(editingItem.transferRequest.requestedQty)
      : ''
  );

  // Stock check for active branch (FR-POS-03: Online blocks unless transfer requested, Offline allows with warning)
  const maxAvailableKg = product.isBulk ? branchStock / 1000 : 0;
  const neededBaseUnits = isWeighingBulkMode
    ? Math.round(parsedWeightKg * 1000)
    : Math.round(selectedUnit.conversion * qty);

  const exceedsStock = alreadyInCartBase + neededBaseUnits > branchStock;
  const blockedByStock = isOnline && exceedsStock;

  const shortageBaseUnits = Math.max(
    0,
    alreadyInCartBase + neededBaseUnits - branchStock
  );
  const activeUnitConversion = isWeighingBulkMode
    ? 1000
    : Math.max(0.0001, selectedUnit.conversion);
  const activeUnitLabel = isWeighingBulkMode ? 'kg' : selectedUnit.shortLabel;
  const defaultTransferQty =
    shortageBaseUnits > 0
      ? isWeighingBulkMode
        ? Number((shortageBaseUnits / 1000).toFixed(2))
        : Math.max(1, Math.ceil(shortageBaseUnits / activeUnitConversion))
      : 0;
  const otherBranches = activeBranches.filter((b) => b.id !== activeBranchId);

  const parsedTransferQty = Number(transferQtyInput.replace(',', '.')) || 0;
  const requestedTransferBaseUnits = Math.round(
    parsedTransferQty * activeUnitConversion
  );
  const selectedSourceBranchStock = selectedTransferBranchId
    ? selectedVariantName
      ? getVariantStockAtBranch(
          product,
          selectedVariantName,
          selectedTransferBranchId
        )
      : product.stockByBranch[selectedTransferBranchId] ?? 0
    : 0;
  const maxRequestableQtyFromSource = isWeighingBulkMode
    ? Number((selectedSourceBranchStock / 1000).toFixed(2))
    : Math.floor(selectedSourceBranchStock / activeUnitConversion);
  const isTransferRequestValid =
    isOnline &&
    exceedsStock &&
    selectedTransferBranchId !== null &&
    parsedTransferQty > 0 &&
    requestedTransferBaseUnits >= shortageBaseUnits &&
    requestedTransferBaseUnits <= selectedSourceBranchStock;

  const finalLineTotal =
    parsedSeadanya !== null && parsedSeadanya > 0
      ? parsedSeadanya
      : referenceStandardPrice;

  const weightUnit =
    sellableUnits.find((u) => u.conversion === 1000) ??
    sellableUnits[0] ??
    selectedUnit;
  const weightVariantRow =
    product.hasVariants && selectedVariantName
      ? product.variants?.find(
          (v) =>
            v.variantName.toLowerCase() === selectedVariantName.toLowerCase() &&
            v.unitId === weightUnit.id
        )
      : undefined;
  const missingVariantMapping = Boolean(
    product.hasVariants &&
      (isWeighingBulkMode ? !weightVariantRow : !selectedVariantRow)
  );

  const hasValidBaseInput =
    !missingVariantMapping &&
    negotiatedEval.status !== 'blocked' &&
    (isWeighingBulkMode ? parsedWeightKg > 0 : qty > 0) &&
    finalLineTotal > 0;

  const isDisabled = blockedByStock || !hasValidBaseInput;

  const submitCartItem = (transferRequest?: CartItemTransferRequest) => {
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

      const isNominalMode = bulkMode === 'rupiah' && !isNegotiated;
      const nominalAmount = isNominalMode
        ? Math.round(Number(perRpStr) || 0)
        : undefined;

      onConfirmAdd({
        productId: product.id,
        name: itemDisplayName,
        unitId: weightUnit.id,
        unitLabel: 'KG',
        variantId: weightVariantRow?.id,
        variantName: selectedVariantName || undefined,
        qty: parsedWeightKg,
        unitPrice: effectiveUnitPricePerKg,
        standardUnitPrice: isNominalMode
          ? effectiveUnitPricePerKg
          : bulkPricePerKg,
        internalUnitCost: bulkCostPerKg,
        baseUnitsPerQty: 1000,
        isBulk: true,
        nominalAmount,
        isPendingCost,
        isNegotiated,
        negotiatedPackQty: isNegotiated ? parsedWeightKg : undefined,
        negotiatedPackPrice: isNegotiated ? effectiveTotal : undefined,
        offlineStockExceeded: !isOnline && exceedsStock,
        transferRequest,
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
      internalUnitCost: selectedUnitInternalCost,
      baseUnitsPerQty: selectedUnit.conversion,
      isPendingCost,
      isNegotiated,
      negotiatedPackQty: isNegotiated ? qty : undefined,
      negotiatedPackPrice: isNegotiated ? parsedSeadanya : undefined,
      offlineStockExceeded: !isOnline && exceedsStock,
      transferRequest,
    });
  };

  const handleConfirm = () => {
    if (isDisabled) return;
    submitCartItem(undefined);
  };

  const handleConfirmTransferRequest = () => {
    if (!hasValidBaseInput || !isTransferRequestValid || !selectedTransferBranchId) {
      return;
    }
    submitCartItem({
      fromBranchId: selectedTransferBranchId,
      requestedQty: parsedTransferQty,
      requestedBaseUnits: requestedTransferBaseUnits,
      unitLabel: activeUnitLabel,
    });
  };

  const seadanyaBorderClass =
    negotiatedEval.status === 'safe_high'
      ? 'border-emerald-600 bg-emerald-50/50 focus:border-emerald-600 focus:ring-emerald-500/25'
      : negotiatedEval.status === 'safe_warn'
      ? 'border-amber-500 bg-amber-50/60 focus:border-amber-500 focus:ring-amber-500/25'
      : negotiatedEval.status === 'blocked'
      ? 'border-red-500 bg-red-50/60 focus:border-red-500 focus:ring-red-500/25'
      : 'border-[#D4DDD1] bg-[#FCFBF8] focus:border-[#506F57] focus:ring-[#84AF78]/35';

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
            const missingVariantForUnit = Boolean(
              product.hasVariants && !variantMatch
            );
            const maxUnits = Math.floor(branchStock / unit.conversion);
            const hasOtherBranchStockForUnit = otherBranches.some((b) => {
              const otherStock = selectedVariantName
                ? getVariantStockAtBranch(product, selectedVariantName, b.id)
                : product.stockByBranch[b.id] ?? 0;
              return Math.floor(otherStock / unit.conversion) > 0;
            });
            const disabledUnit =
              missingVariantForUnit ||
              (isOnline && maxUnits <= 0 && !hasOtherBranchStockForUnit);

            return (
              <button
                key={unit.id}
                type="button"
                disabled={disabledUnit}
                title={
                  missingVariantForUnit
                    ? `Satuan ${unit.label} belum didaftarkan untuk varian ${selectedVariantName} di Pengaturan Varian.`
                    : undefined
                }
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
                {missingVariantForUnit ? (
                  <span className="block mt-1 text-[10px] font-semibold text-amber-800">
                    Varian ini belum didaftarkan
                  </span>
                ) : (
                  displayBarcode && (
                    <span className="block mt-1 font-mono text-[10px] text-[#6F866C] truncate">
                      {displayBarcode}
                    </span>
                  )
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quantity Selector */}
      <div className="flex items-center justify-between bg-[#F6F5F0] border border-[#DFE5DC] rounded-xl px-4 py-2.5">
        <span className="text-sm font-semibold text-[#1C342C]">
          Jumlah
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setQtyInput(String(Math.max(1, qty - 1)));
              setSeadanyaInput('');
            }}
            className="w-11 h-11 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] hover:bg-[#EAF3E7] text-[#1C342C] flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <input
            type="text"
            inputMode="numeric"
            aria-label="Jumlah barang"
            value={qtyInput}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/[^\d]/g, '');
              setQtyInput(cleaned);
              setSeadanyaInput('');
            }}
            onBlur={() => {
              if (!qtyInput || Number(qtyInput) < 1) {
                setQtyInput('1');
              } else {
                setQtyInput(String(Number(qtyInput)));
              }
            }}
            className="w-16 h-11 text-center rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-base font-bold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#506F57]"
          />
          <button
            type="button"
            onClick={() => {
              setQtyInput(String(Math.max(1, qty + 1)));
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
    <ModalShell
      title={
        selectedVariantName
          ? `${product.name} - ${selectedVariantName}`
          : product.name
      }
      subtitle={
        selectedVariantName
          ? `Stok ${selectedVariantName} tersedia: ${formatStockBaseWithUnits(branchStock, product)}`
          : `Stok tersedia: ${formatMultiUnitStock(product, activeBranchId)}`
      }
      icon={<ProductThumbnail imageUrl={product.imageUrl} name={product.name} size="sm" />}
      plainIcon
      onClose={onClose}
      bodyClassName="space-y-5"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <p className="text-[11px] text-[#526B65]">
              Subtotal Item {isWeighingBulkMode ? `(${formatWeightKg(parsedWeightKg)})` : ''}
            </p>
            <p className="text-base sm:text-lg font-extrabold text-[#1C342C] tabular-nums">
              {formatRupiah(finalLineTotal)}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-full border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#ECEEE9] text-[#435B4D] font-semibold text-xs sm:text-sm cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isDisabled}
              onClick={handleConfirm}
              className={`h-11 px-4 sm:px-6 rounded-full font-bold text-xs sm:text-sm transition-colors ${
                isDisabled
                  ? 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
                  : 'bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] cursor-pointer'
              }`}
            >
              {editingItem ? 'Update Barang' : 'Masukkan Keranjang'}
            </button>
          </div>
        </div>
      }
    >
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
                  const currentHasVariant = product.variants?.some(
                    (v) =>
                      v.variantName.toLowerCase() === vName.toLowerCase() &&
                      v.unitId === selectedUnitId
                  );
                  if (!currentHasVariant) {
                    setSelectedUnitId(findFirstUnitIdForVariant(vName));
                  }
                  setSeadanyaInput('');
                  setSelectedTransferBranchId(null);
                  setTransferQtyInput('');
                }}
                className={`min-h-[40px] px-4 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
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
        <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#EFEFE8] border border-[#DFE5DC]">
          <button
            type="button"
            onClick={() => {
              setBulkMode('unit');
              setSeadanyaInput('');
            }}
            className={`min-h-[40px] px-1.5 rounded-full text-[10px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              bulkMode === 'unit'
                ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
                : 'text-[#435B4D] hover:text-[#1C342C]'
            }`}
          >
            <Package className="w-3.5 h-3.5 shrink-0" />
            <span>Satuan Jadi</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setBulkMode('weight');
              setSeadanyaInput('');
            }}
            className={`min-h-[40px] px-1.5 rounded-full text-[10px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              bulkMode === 'weight'
                ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
                : 'text-[#435B4D] hover:text-[#1C342C]'
            }`}
          >
            <Scale className="w-3.5 h-3.5 shrink-0" />
            <span>Berat (kg)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setBulkMode('rupiah');
              setSeadanyaInput('');
            }}
            className={`min-h-[40px] px-1.5 rounded-full text-[10px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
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
            <div className="rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] px-3.5 py-2.5 text-xs text-[#435B4D] space-y-0.5">
              <p className="font-semibold text-[#1C342C] tabular-nums">
                Harga patokan mengikuti harga 1 kg ({formatRupiah(bulkPricePerKg)}/kg).
              </p>
            </div>

            <div>
              <label
                htmlFor="bulk-weight-input"
                className="block text-xs font-semibold text-[#435B4D] mb-1.5"
              >
                Input Berat Desimal (kg)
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
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] px-3.5 py-2.5 text-xs text-[#435B4D] space-y-0.5">
              <p className="font-semibold text-[#1C342C] tabular-nums">
                Berat dihitung dari patokan harga 1 kg ({formatRupiah(bulkPricePerKg)}/kg).
              </p>
              <p className="text-[11px] text-[#526B65]">
                Total di struk mengikuti nominal yang diinput tanpa selisih pembulatan
              </p>
            </div>

            <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-2">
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
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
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
      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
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
              className={`w-full min-h-[46px] pl-11 pr-4 rounded-full border-2 text-base font-bold text-[#1C342C] placeholder:text-sm placeholder:font-normal placeholder:text-[#6F866C]/70 tabular-nums focus:outline-none focus:ring-2 transition-colors ${seadanyaBorderClass}`}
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

    {missingVariantMapping && (
      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900 flex items-start gap-2">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
        <span>
          Satuan {isWeighingBulkMode ? weightUnit.label : selectedUnit.label}{' '}
          belum didaftarkan untuk varian {selectedVariantName}. Tambahkan
          terlebih dahulu di Edit Produk → Pengaturan Varian.
        </span>
      </div>
    )}

    {exceedsStock &&
      (isOnline ? (
        <div className="space-y-3">
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              Stok cabang aktif kurang ({defaultTransferQty} {activeUnitLabel}). Pilih cabang lain di bawah untuk meminta barang otomatis saat transaksi dibayar.
            </span>
          </div>

          {/* Section: Stok Cabang Lain Tersedia */}
          <div className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#1C342C] inline-flex items-center gap-1.5">
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#506F57]" />
                <span>Stok Cabang Lain Tersedia</span>
              </p>
              <span className="text-[11px] font-semibold text-[#6F866C]">
                Butuh min. {defaultTransferQty} {activeUnitLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {otherBranches.map((branch) => {
                const otherStockBase = selectedVariantName
                  ? getVariantStockAtBranch(
                      product,
                      selectedVariantName,
                      branch.id
                    )
                  : product.stockByBranch[branch.id] ?? 0;
                const isEnough = otherStockBase >= shortageBaseUnits;
                const isPicked = selectedTransferBranchId === branch.id;

                return (
                  <button
                    key={branch.id}
                    type="button"
                    disabled={!isEnough}
                    onClick={() => {
                      setSelectedTransferBranchId(branch.id);
                      setTransferQtyInput(String(defaultTransferQty));
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      !isEnough
                        ? 'bg-[#ECEEE9] border-[#D6DDD7] opacity-60 cursor-not-allowed'
                        : isPicked
                        ? 'bg-[#EAF3E7] border-[#506F57] ring-1 ring-[#506F57] cursor-pointer'
                        : 'bg-[#FCFBF8] border-[#DFE5DC] hover:border-[#84AF78] hover:bg-[#EAF3E7]/50 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1C342C] inline-flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[#506F57]" />
                        <span>{branch.name}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          isEnough
                            ? 'bg-[#EAF3E7] text-[#1C342C]'
                            : 'bg-[#EFEFE8] text-[#6F866C]'
                        }`}
                      >
                        {isEnough ? 'Cukup' : 'Kurang'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-[#526B65] tabular-nums">
                      Sisa stok:{' '}
                      {selectedVariantName
                        ? formatStockBaseWithUnits(otherStockBase, product)
                        : formatMultiUnitStock(product, branch.id)}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Form Ringkas Minta Barang */}
            {selectedTransferBranchId && (
              <div className="rounded-xl bg-[#FCFBF8] border border-[#A9CD9E] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#1C342C]">
                    Minta dari {getBranchInfo(selectedTransferBranchId).name}
                  </span>
                  <span className="text-[#526B65] font-medium">
                    {selectedVariantName
                      ? `${product.name} - ${selectedVariantName}`
                      : product.name}{' '}
                    ({activeUnitLabel})
                  </span>
                </div>

                <div className="flex flex-wrap items-end gap-2.5">
                  <div className="flex-1 min-w-[140px]">
                    <label
                      htmlFor="transfer-request-qty"
                      className="block text-[11px] font-bold text-[#435B4D] mb-1"
                    >
                      Jumlah Diminta ({activeUnitLabel}) · Maks.{' '}
                      {maxRequestableQtyFromSource}
                    </label>
                    <input
                      id="transfer-request-qty"
                      type="number"
                      min={defaultTransferQty}
                      max={maxRequestableQtyFromSource}
                      step={isWeighingBulkMode ? '0.05' : '1'}
                      value={transferQtyInput}
                      onChange={(e) => setTransferQtyInput(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-extrabold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={!hasValidBaseInput || !isTransferRequestValid}
                    onClick={handleConfirmTransferRequest}
                    className={`min-h-[42px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      hasValidBaseInput && isTransferRequestValid
                        ? 'bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] cursor-pointer shadow-sm'
                        : 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
                    }`}
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Minta Barang</span>
                  </button>
                </div>

                {!isTransferRequestValid && parsedTransferQty > 0 && (
                  <p className="text-[11px] font-semibold text-red-700">
                    Jumlah diminta minimal {defaultTransferQty} {activeUnitLabel} dan tidak melebihi stok cabang asal ({maxRequestableQtyFromSource} {activeUnitLabel}).
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs font-semibold text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>
            Mode Offline: Minta stok dari cabang lain memerlukan koneksi Online. Transaksi tetap diizinkan dan akan dicatat ke Daftar Tinjauan Admin.
          </span>
        </div>
      ))}

    </ModalShell>
  );
}
