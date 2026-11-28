import { Trash2, X } from 'lucide-react';
import type { HeldCart } from '@/src/types/pos';
import { calculateCartTotals, formatRupiah } from '@/src/utils/posHelpers';

interface HeldCartsPopoverProps {
  heldCarts: HeldCart[];
  onResume: (heldId: string) => void;
  onDelete: (heldId: string) => void;
  onClose: () => void;
}

export function HeldCartsPopover({
  heldCarts,
  onResume,
  onDelete,
  onClose,
}: HeldCartsPopoverProps) {
  return (
    <div className="absolute left-0 top-[50px] z-30 w-full bg-[#FCFBF8] border border-[#DFE5DC] rounded-xl shadow-[0_14px_32px_-8px_rgba(28,52,44,0.2)] p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-bold text-[#1C342C]">
          Transaksi Ditahan ({heldCarts.length})
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-[#526B65] hover:bg-[#F6F5F0] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {heldCarts.map((held) => {
          const heldTotals = calculateCartTotals(held.items, held.discount);
          return (
            <div
              key={held.id}
              className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F6F5F0] border border-[#DFE5DC]"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1C342C] truncate">
                  {held.customer ? held.customer.name : 'Pelanggan Umum'} ·{' '}
                  {held.items.length} item
                </p>
                <p className="text-[11px] text-[#526B65] tabular-nums">
                  {held.heldAt} · {formatRupiah(heldTotals.total)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onResume(held.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-xs font-semibold cursor-pointer"
                >
                  Lanjut
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(held.id)}
                  className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                  aria-label="Hapus transaksi ditahan"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
