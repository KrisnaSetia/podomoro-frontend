import { ArrowLeftRight, Lock, Minus, Plus, Trash2 } from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import { useSettings } from '@/src/context/SettingsContext';
import type { CartItem, Product } from '@/src/types/pos';
import {
  formatCartItemRateLabel,
  formatRupiah,
  formatWeightKg,
  getSellableUnits,
  isNominalBulkItem,
} from '@/src/utils/posHelpers';

interface CartItemRowProps {
  item: CartItem;
  product: Product | undefined;
  isHighlighted: boolean;
  setRowRef: (el: HTMLDivElement | null) => void;
  onEditItem: (item: CartItem) => void;
  onUpdateQty: (itemId: string, nextQty: number) => void;
  onChangeUnit: (itemId: string, nextUnitId: string) => void;
  onRemoveItem: (itemId: string) => void;
}

export function CartItemRow({
  item,
  product,
  isHighlighted,
  setRowRef,
  onEditItem,
  onUpdateQty,
  onChangeUnit,
  onRemoveItem,
}: CartItemRowProps) {
  const { getBranchInfo } = useSettings();
  const isNominalBulk = isNominalBulkItem(item);
  const lineSubtotal = isNominalBulk && item.nominalAmount
    ? Math.round(item.nominalAmount)
    : Math.round(item.qty * item.unitPrice);
  const sellableUnits = product ? getSellableUnits(product) : [];
  const canEditInModal = !item.locked && !item.isCustom && Boolean(product);
  const canChangeUnit =
    !item.locked &&
    !item.isCustom &&
    !item.isBulk &&
    !item.isBundle &&
    sellableUnits.length > 1;
  const qtyStep =
    item.isNegotiated && item.negotiatedPackQty && item.negotiatedPackQty > 0
      ? item.negotiatedPackQty
      : item.isBulk
      ? 0.25
      : 1;

  return (
    <div
      ref={setRowRef}
      onClick={canEditInModal ? () => onEditItem(item) : undefined}
      className={`rounded-2xl border p-3 transition-colors duration-300 ${
        isHighlighted
          ? 'bg-amber-100/90 border-amber-300 shadow-sm'
          : item.locked
          ? 'bg-[#EFEFE8]/80 border-[#D8E0D6]'
          : canEditInModal
          ? 'bg-[#F6F5F0]/70 border-[#DFE5DC] hover:border-[#84AF78] cursor-pointer'
          : 'bg-[#F6F5F0]/70 border-[#DFE5DC]'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <ProductThumbnail
            imageUrl={product?.imageUrl}
            name={item.name}
            size="xs"
            className="mt-0.5"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              {item.locked && (
                <Lock
                  className="w-3.5 h-3.5 text-[#526B65] shrink-0"
                  aria-label="Item terkunci"
                />
              )}
              <h3 className="min-w-0 text-[13.5px] font-bold text-[#1C342C] leading-snug truncate">
                {canEditInModal ? (
                  <button
                    type="button"
                    aria-label={`Ubah ${item.name}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onEditItem(item);
                    }}
                    className="block max-w-full truncate text-left cursor-pointer focus-visible:underline"
                  >
                    {item.name}
                  </button>
                ) : item.name}
              </h3>
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#526B65]">
              <span className="tabular-nums">
                {formatCartItemRateLabel(item)}
              </span>
              {item.isNegotiated && (
                <span className="text-[#435B4D] font-semibold">
                  · Seadanya
                </span>
              )}
              {item.isBundle && item.bundleLabel && (
                <span className="text-[#506F57] font-semibold">
                  · {item.bundleLabel}
                </span>
              )}
              {item.isCustom && (
                <span className="text-[#526B65] font-medium">
                  · Custom
                </span>
              )}
              {item.isPendingCost && (
                <span className="font-semibold text-amber-800">· Harga Pas</span>
              )}
            </div>
            {item.transferRequest && (
              <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] px-2 py-0.5 text-[10px] font-bold text-[#1C342C] tabular-nums">
                <ArrowLeftRight className="w-3 h-3 text-[#506F57] shrink-0" aria-hidden="true" />
                <span>
                  Transfer dari {getBranchInfo(item.transferRequest.fromBranchId).name}: +
                  {item.transferRequest.requestedQty}{' '}
                  {item.transferRequest.unitLabel}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-[13.5px] font-extrabold text-[#1C342C] tabular-nums">
            {formatRupiah(lineSubtotal)}
          </p>
          {!isNominalBulk && item.standardUnitPrice > item.unitPrice && (
            <p className="text-[10.5px] text-[#6F866C] line-through tabular-nums">
              {formatRupiah(Math.round(item.qty * item.standardUnitPrice))}
            </p>
          )}
        </div>
      </div>

      {/* Controls row */}
      <div
        className="mt-2 pt-2 border-t border-[#E4EAE1] flex flex-wrap items-center justify-between gap-2"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {canChangeUnit ? (
            <SelectDropdown
              value={item.unitId}
              onChange={(nextUnitId) => onChangeUnit(item.id, nextUnitId)}
              ariaLabel={`Ubah satuan ${item.name}`}
              variant="pill"
              size="sm"
              options={sellableUnits.map((u) => ({
                value: u.id,
                label: u.label,
              }))}
            />
          ) : (
            <span className="text-[11px] font-medium text-[#526B65] px-1">
              {item.locked
                ? `Terkunci · ${
                    item.isBulk
                      ? formatWeightKg(item.qty)
                      : `${item.qty} ${item.unitLabel}`
                  }`
                : item.isBulk
                ? formatWeightKg(item.qty)
                : item.unitLabel}
            </span>
          )}
        </div>

        {!item.locked && (
          <div className="flex items-center gap-1 shrink-0">
            {!isNominalBulk && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateQty(
                      item.id,
                      item.isBulk
                        ? Number(Math.max(qtyStep, item.qty - qtyStep).toFixed(3))
                        : Math.max(qtyStep, item.qty - qtyStep)
                    )
                  }
                  aria-label="Kurangi jumlah"
                  className="w-8 h-8 rounded-full border border-[#D4DDD1] bg-[#FCFBF8] hover:bg-[#EAF3E7] text-[#1C342C] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>

                <span className="min-w-[36px] text-center text-xs font-bold text-[#1C342C] tabular-nums">
                  {item.isBulk ? item.qty.toString().replace('.', ',') : item.qty}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateQty(
                      item.id,
                      item.isBulk
                        ? Number((item.qty + qtyStep).toFixed(3))
                        : item.qty + qtyStep
                    )
                  }
                  aria-label="Tambah jumlah"
                  className="w-8 h-8 rounded-full border border-[#D4DDD1] bg-[#FCFBF8] hover:bg-[#EAF3E7] text-[#1C342C] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onRemoveItem(item.id)}
              aria-label={`Hapus ${item.name}`}
              className="w-8 h-8 rounded-full border border-transparent text-[#6F866C] hover:text-red-700 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer ml-0.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
