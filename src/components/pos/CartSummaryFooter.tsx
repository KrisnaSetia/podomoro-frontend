import { BadgePercent, User } from 'lucide-react';
import type { Customer } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

interface CartSummaryFooterProps {
  subtotal: number;
  discountAmount: number;
  totalSavings: number;
  discountLabel?: string;
  selectedCustomer: Customer | null;
  hasItems: boolean;
  isRevision: boolean;
  previousTotal: number;
  amountDue: number;
  canCheckout: boolean;
  onOpenDiscountModal: () => void;
  onOpenCustomerModal: () => void;
  onOpenPayment: () => void;
}

export function CartSummaryFooter({
  subtotal,
  discountAmount,
  totalSavings,
  discountLabel,
  selectedCustomer,
  hasItems,
  isRevision,
  previousTotal,
  amountDue,
  canCheckout,
  onOpenDiscountModal,
  onOpenCustomerModal,
  onOpenPayment,
}: CartSummaryFooterProps) {
  return (
    <div className="px-4 pt-3 pb-4 bg-[#FCFBF8] space-y-3 shrink-0">
      {/* Totals Breakdown */}
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between text-[#526B65]">
          <span>Subtotal</span>
          <span className="font-semibold text-[#1C342C] tabular-nums">
            {formatRupiah(subtotal)}
          </span>
        </div>

        <div className="flex items-center justify-between text-[#526B65]">
          <span>Diskon</span>
          <span className="font-semibold text-[#506F57] tabular-nums">
            {discountAmount > 0 ? `- ${formatRupiah(discountAmount)}` : 'Rp 0'}
          </span>
        </div>

        {totalSavings > 0 && (
          <div className="flex items-center justify-between text-[#526B65]">
            <span>Total Hemat</span>
            <span className="font-semibold text-[#435B4D] tabular-nums">
              {formatRupiah(totalSavings)}
            </span>
          </div>
        )}

        {isRevision && (
          <>
            <div className="pt-1.5 border-t border-dashed border-[#DFE5DC] flex items-center justify-between text-[#526B65]">
              <span>Nota Sebelumnya</span>
              <span className="font-semibold text-[#1C342C] tabular-nums">
                {formatRupiah(previousTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#1C342C] font-bold">
              <span>Selisih Tambahan</span>
              <span className="tabular-nums text-[#506F57]">
                {formatRupiah(amountDue)}
              </span>
            </div>
          </>
        )}

        <div className="pt-2 border-t border-dashed border-[#DFE5DC] flex items-center justify-between">
          <span className="text-sm font-extrabold tracking-wide text-[#1C342C]">
            TOTAL
          </span>
          <span className="text-lg font-extrabold text-[#1C342C] tabular-nums">
            {formatRupiah(amountDue)}
          </span>
        </div>
      </div>

      {/* 2-Column Pill Actions above Main CTA (matching mockup's Promo | Payment Method row) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onOpenDiscountModal}
          disabled={!hasItems}
          className={`h-10 px-3 rounded-full border text-xs font-semibold inline-flex items-center justify-between gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
            !hasItems
              ? 'bg-[#F6F5F0] border-[#E8ECE5] text-[#6F866C]/50 cursor-not-allowed'
              : discountLabel
              ? 'bg-[#EAF3E7] border-[#84AF78] text-[#1C342C] cursor-pointer'
              : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#526B65] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] cursor-pointer'
          }`}
        >
          <span className="truncate">
            {discountLabel ? discountLabel : 'Tambah Diskon'}
          </span>
          <BadgePercent className="w-4 h-4 shrink-0 text-[#506F57]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenCustomerModal}
          className={`h-10 px-3 rounded-full border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
            selectedCustomer
              ? 'bg-[#EAF3E7] border-[#1C342C] text-[#1C342C]'
              : 'bg-[#FCFBF8] border-[#1C342C] text-[#1C342C] hover:bg-[#F6F5F0]'
          }`}
        >
          <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {selectedCustomer ? selectedCustomer.type : 'Pilih Pelanggan'}
          </span>
        </button>
      </div>

      {/* Primary Place Order / Bayar CTA */}
      <button
        type="button"
        onClick={onOpenPayment}
        disabled={!canCheckout}
        className={`w-full min-h-[50px] px-5 rounded-2xl font-bold text-sm tracking-wide flex items-center justify-between transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C342C] focus-visible:ring-offset-2 ${
          canCheckout
            ? 'bg-[#1C342C] hover:bg-[#27443A] active:bg-[#142720] text-[#FCFBF8] shadow-[0_8px_20px_-6px_rgba(28,52,44,0.38)] cursor-pointer'
            : 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
        }`}
      >
        <span>{isRevision ? 'BAYAR SELISIH' : 'BAYAR SEKARANG'}</span>
        <span className="text-base font-extrabold tabular-nums">
          {formatRupiah(amountDue)}
        </span>
      </button>
    </div>
  );
}
