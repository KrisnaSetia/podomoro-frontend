import { formatRupiah } from '@/src/utils/posHelpers';

interface CartSummaryFooterProps {
  subtotal: number;
  discountAmount: number;
  totalSavings: number;
  isRevision: boolean;
  previousTotal: number;
  amountDue: number;
  canCheckout: boolean;
  onOpenPayment: () => void;
}

export function CartSummaryFooter({
  subtotal,
  discountAmount,
  totalSavings,
  isRevision,
  previousTotal,
  amountDue,
  canCheckout,
  onOpenPayment,
}: CartSummaryFooterProps) {
  return (
    <div className="p-4 bg-[#FCFBF8] border-t border-[#DFE5DC] shadow-[0_-8px_24px_-12px_rgba(28,52,44,0.1)] space-y-3 shrink-0">
      <div className="space-y-1.5 text-sm">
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

        <div className="flex items-center justify-between text-[#526B65]">
          <span>Total Hemat</span>
          <span className="font-semibold text-[#435B4D] tabular-nums">
            {formatRupiah(totalSavings)}
          </span>
        </div>

        {isRevision && (
          <>
            <div className="pt-1.5 border-t border-[#E8ECE5] flex items-center justify-between text-[#526B65]">
              <span>Total Nota Sebelumnya</span>
              <span className="font-semibold text-[#1C342C] tabular-nums">
                {formatRupiah(previousTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#1C342C] font-bold">
              <span>Selisih Tambahan Bayar</span>
              <span className="tabular-nums text-[#506F57]">
                {formatRupiah(amountDue)}
              </span>
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenPayment}
        disabled={!canCheckout}
        className={`w-full min-h-[54px] px-5 rounded-xl font-bold text-base tracking-wide flex items-center justify-between transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C342C] focus-visible:ring-offset-2 ${
          canCheckout
            ? 'bg-[#1C342C] hover:bg-[#27443A] active:bg-[#142720] text-[#FCFBF8] shadow-[0_8px_20px_-6px_rgba(28,52,44,0.4)] cursor-pointer'
            : 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
        }`}
      >
        <span>{isRevision ? 'BAYAR SELISIH' : 'BAYAR'}</span>
        <span className="text-lg font-extrabold tabular-nums">
          {formatRupiah(amountDue)}
        </span>
      </button>
    </div>
  );
}
