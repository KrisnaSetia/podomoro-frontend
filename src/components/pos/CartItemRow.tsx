import { Lock, Minus, Plus, Trash2 } from 'lucide-react';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import type { CartItem, Product } from '@/src/types/pos';
import {
  formatCartItemRateLabel,
  formatRupiah,
  formatWeightKg,
  getSellableUnits,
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
  const lineSubtotal = Math.round(item.qty * item.unitPrice);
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
      title={canEditInModal ? 'Klik untuk ubah satuan, jumlah, atau harga SEADANYA' : undefined}
      className={`rounded-xl border p-3 transition-colors duration-200 ${
        isHighlighted
          ? 'bg-amber-100/90 border-amber-300 shadow-sm'
          : item.locked
          ? 'bg-[#EFEFE8]/80 border-[#D8E0D6]'
          : canEditInModal
          ? 'bg-[#FCFBF8] border-[#DFE5DC] shadow-[0_2px_8px_-4px_rgba(28,52,44,0.06)] hover:border-[#84AF78] hover:bg-[#F9FAF6] cursor-pointer'
          : 'bg-[#FCFBF8] border-[#DFE5DC] shadow-[0_2px_8px_-4px_rgba(28,52,44,0.06)]'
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
              <h3 className="text-sm font-bold text-[#1C342C] leading-snug truncate">
                {item.name}
              </h3>
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#526B65]">
              <span className="tabular-nums">
                {formatCartItemRateLabel(item)}
              </span>
              {item.isNegotiated && (
                <span className="text-[#435B4D] font-semibold">
                  · Harga Kesepakatan
                </span>
              )}
              {item.isBundle && item.bundleLabel && (
                <span className="text-[#506F57] font-semibold">
                  · {item.bundleLabel}
                </span>
              )}
              {item.isCustom && (
                <span className="text-[#526B65] font-medium">
                  · Nominal Custom
                </span>
              )}
              {item.isPendingCost && (
                <span className="text-amber-800 font-semibold">
                  · Harga Pas
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-sm font-bold text-[#1C342C] tabular-nums">
            {formatRupiah(lineSubtotal)}
          </p>
          {item.standardUnitPrice > item.unitPrice && (
            <p className="text-[11px] text-[#6F866C] line-through tabular-nums">
              {formatRupiah(Math.round(item.qty * item.standardUnitPrice))}
            </p>
          )}
        </div>
      </div>

      {/* Controls row */}
      <div className="mt-2.5 pt-2 border-t border-[#E8ECE5] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {canChangeUnit ? (
            <select
              value={item.unitId}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onChangeUnit(item.id, e.target.value)}
              aria-label={`Ubah satuan ${item.name}`}
              className="h-9 px-2 rounded-lg border border-[#D4DDD1] bg-[#F6F5F0] text-xs font-semibold text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#506F57] cursor-pointer"
            >
              {sellableUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs font-medium text-[#526B65] px-1">
              {item.locked
                ? `Terkunci · ${
                    item.isBulk ? formatWeightKg(item.qty) : `${item.qty} ${item.unitLabel}`
                  }`
                : item.isBulk
                ? formatWeightKg(item.qty)
                : item.unitLabel}
            </span>
          )}
        </div>

        {!item.locked && (
          <div
            className="flex items-center gap-1.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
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
              className="w-9 h-9 rounded-lg border border-[#D4DDD1] bg-[#F6F5F0] hover:bg-[#EAF3E7] text-[#1C342C] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>

            <span className="min-w-[42px] text-center text-sm font-bold text-[#1C342C] tabular-nums">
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
              className="w-9 h-9 rounded-lg border border-[#D4DDD1] bg-[#F6F5F0] hover:bg-[#EAF3E7] text-[#1C342C] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onRemoveItem(item.id)}
              aria-label={`Hapus ${item.name}`}
              className="w-9 h-9 rounded-lg border border-transparent text-[#6F866C] hover:text-red-700 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer ml-0.5"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
