import { useEffect, useRef, useState } from 'react';
import { Clock, Pencil, ReceiptText, ShoppingBag, Trash2, X } from 'lucide-react';
import { CartItemRow } from '@/src/components/pos/CartItemRow';
import { CartSummaryFooter } from '@/src/components/pos/CartSummaryFooter';
import { HeldCartsPopover } from '@/src/components/pos/HeldCartsPopover';
import type {
  CartDiscount,
  CartItem,
  Customer,
  HeldCart,
  Product,
  Transaction,
} from '@/src/types/pos';
import { calculateCartTotals } from '@/src/utils/posHelpers';

interface CartPanelProps {
  items: CartItem[];
  products: Product[];
  selectedCustomer: Customer | null;
  discount: CartDiscount | null;
  heldCarts: HeldCart[];
  editingTransaction: Transaction | null;
  highlightedItemId: string | null;
  onOpenCustomerModal: () => void;
  onOpenDiscountModal: () => void;
  onHoldCart: () => void;
  onResumeHeldCart: (heldId: string) => void;
  onDeleteHeldCart: (heldId: string) => void;
  onClearCart: () => void;
  onCancelEditRevision: () => void;
  onEditItem: (item: CartItem) => void;
  onUpdateQty: (itemId: string, nextQty: number) => void;
  onChangeUnit: (itemId: string, nextUnitId: string) => void;
  onRemoveItem: (itemId: string) => void;
  onOpenPayment: () => void;
  onCloseMobileCart?: () => void;
}

export function CartPanel({
  items,
  products,
  selectedCustomer,
  discount,
  heldCarts,
  editingTransaction,
  highlightedItemId,
  onOpenCustomerModal,
  onOpenDiscountModal,
  onHoldCart,
  onResumeHeldCart,
  onDeleteHeldCart,
  onClearCart,
  onCancelEditRevision,
  onEditItem,
  onUpdateQty,
  onChangeUnit,
  onRemoveItem,
  onOpenPayment,
  onCloseMobileCart,
}: CartPanelProps) {
  const [showHeldList, setShowHeldList] = useState(false);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!highlightedItemId) return;
    const targetEl = itemRefs.current[highlightedItemId];
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [highlightedItemId, items.length]);

  const { subtotal, discountAmount, total, totalSavings } = calculateCartTotals(
    items,
    discount
  );

  const hasNewItemsInRevision = editingTransaction
    ? items.some((item) => !item.locked)
    : false;

  const previousTotal = editingTransaction ? editingTransaction.total : 0;
  const amountDue = editingTransaction
    ? Math.max(0, total - previousTotal)
    : total;

  const canCheckout = editingTransaction
    ? hasNewItemsInRevision && amountDue >= 0
    : items.length > 0 && total > 0;

  return (
    <aside className="w-full sm:max-w-[420px] lg:w-[360px] xl:w-[410px] 2xl:w-[440px] h-full bg-[#FCFBF8] border-l border-[#DFE5DC] flex flex-col shrink-0 shadow-[-8px_0_24px_-16px_rgba(28,52,44,0.12)]">
      {onCloseMobileCart && (
        <div className="lg:hidden px-4 py-2.5 border-b border-[#ECEFE9] bg-[#F6F5F0] flex items-center justify-between shrink-0">
          <span className="text-xs font-bold text-[#1C342C]">
            Ringkasan Keranjang
          </span>
          <button
            type="button"
            onClick={onCloseMobileCart}
            className="h-8 px-2.5 rounded-full bg-[#FCFBF8] border border-[#DFE5DC] text-xs font-semibold text-[#1C342C] inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tutup</span>
          </button>
        </div>
      )}

      {/* Top Customer & Receipt Header (matching mockup right panel header) */}
      <div className="px-4 pt-4 pb-3 border-b border-[#ECEFE9] space-y-3 bg-[#FCFBF8] shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (heldCarts.length > 0 && !editingTransaction) {
                setShowHeldList((prev) => !prev);
              }
            }}
            disabled={heldCarts.length === 0 || Boolean(editingTransaction)}
            title={
              heldCarts.length > 0
                ? `Lihat ${heldCarts.length} transaksi ditahan`
                : 'Belum ada transaksi ditahan'
            }
            aria-label="Transaksi Ditahan"
            className={`relative w-10 h-10 rounded-full border flex items-center justify-center transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
              heldCarts.length > 0 && !editingTransaction
                ? 'bg-[#EAF3E7] border-[#A9CD9E] text-[#1C342C] hover:bg-[#DCECD7] cursor-pointer'
                : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#6F866C] cursor-default'
            }`}
          >
            <ReceiptText className="w-4 h-4" aria-hidden="true" />
            {heldCarts.length > 0 && !editingTransaction && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1C342C] text-[#FCFBF8] text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums">
                {heldCarts.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCustomerModal}
            className="min-w-0 flex-1 text-center px-2 py-0.5 rounded-xl hover:bg-[#F6F5F0] transition-colors cursor-pointer"
          >
            <p className="text-sm font-bold text-[#1C342C] truncate">
              {selectedCustomer ? selectedCustomer.name : 'Pelanggan Umum'}
            </p>
            <p className="text-[11px] font-medium text-[#6F866C] truncate">
              {editingTransaction
                ? `Revisi #${editingTransaction.receiptNumber}`
                : selectedCustomer
                ? `${selectedCustomer.type} · ${selectedCustomer.segment}`
                : 'Transaksi Baru'}
            </p>
          </button>

          <button
            type="button"
            onClick={onOpenCustomerModal}
            title="Pilih / Ubah Pelanggan"
            aria-label="Pilih Pelanggan"
            className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
              selectedCustomer
                ? 'bg-[#EAF3E7] border-[#84AF78] text-[#1C342C]'
                : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]'
            }`}
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 2-Column Pill Action Row (Hold / Resume & Clear Cart) */}
        <div className="grid grid-cols-2 gap-2 relative">
          {items.length === 0 && heldCarts.length > 0 && !editingTransaction ? (
            <button
              type="button"
              onClick={() => setShowHeldList((prev) => !prev)}
              className="h-9 px-3 rounded-full border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Ditahan ({heldCarts.length})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onHoldCart}
              disabled={items.length === 0 || Boolean(editingTransaction)}
              className={`h-9 px-3 rounded-full border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
                items.length === 0 || Boolean(editingTransaction)
                  ? 'bg-[#F6F5F0] border-[#E8ECE5] text-[#6F866C]/50 cursor-not-allowed'
                  : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] cursor-pointer'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Tahan Nota</span>
            </button>
          )}

          <button
            type="button"
            onClick={editingTransaction ? onCancelEditRevision : onClearCart}
            disabled={items.length === 0 && !editingTransaction}
            className={`h-9 px-3 rounded-full border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
              items.length === 0 && !editingTransaction
                ? 'bg-[#F6F5F0] border-[#E8ECE5] text-[#6F866C]/50 cursor-not-allowed'
                : 'bg-[#FCFBF8] border-[#DFE5DC] text-red-700 hover:bg-red-50 hover:border-red-200 cursor-pointer'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{editingTransaction ? 'Batal Revisi' : 'Hapus Semua'}</span>
          </button>

          {showHeldList && heldCarts.length > 0 && (
            <HeldCartsPopover
              heldCarts={heldCarts}
              onResume={(heldId) => {
                onResumeHeldCart(heldId);
                setShowHeldList(false);
              }}
              onDelete={onDeleteHeldCart}
              onClose={() => setShowHeldList(false)}
            />
          )}
        </div>

        {/* Revision Mode Banner */}
        {editingTransaction && (
          <div className="rounded-xl bg-[#EAF3E7] border border-[#84AF78] px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1C342C] truncate">
                Mode Tambah Barang · {editingTransaction.receiptNumber}
              </p>
              <p className="text-[11px] text-[#435B4D]">
                Item lama terkunci. Pilih tambahan di katalog kiri.
              </p>
            </div>
            <span className="text-[11px] font-bold text-[#1C342C] bg-[#FCFBF8] border border-[#A9CD9E] px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
              Revisi ke-{editingTransaction.revisionCount + 1}
            </span>
          </div>
        )}
      </div>

      {/* Scrollable Cart Items */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2 bg-[#FCFBF8]">
        {items.length === 0 ? (
          <div className="min-h-full flex flex-col items-center justify-center text-center px-6 py-6">
            <div className="w-12 h-12 shrink-0 rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] text-[#6F866C] flex items-center justify-center mb-3">
              <ShoppingBag className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#526B65]">
              Belum ada barang dipilih
            </p>
            <p className="mt-1 text-xs text-[#6F866C] max-w-[230px] leading-relaxed">
              Pilih barang di katalog sebelah kiri atau gunakan Item Custom untuk nominal bebas.
            </p>
          </div>
        ) : (
          items.map((item) => {
            const product = item.productId
              ? products.find((p) => p.id === item.productId)
              : undefined;

            return (
              <CartItemRow
                key={item.id}
                item={item}
                product={product}
                isHighlighted={highlightedItemId === item.id}
                setRowRef={(el) => {
                  itemRefs.current[item.id] = el;
                }}
                onEditItem={onEditItem}
                onUpdateQty={onUpdateQty}
                onChangeUnit={onChangeUnit}
                onRemoveItem={onRemoveItem}
              />
            );
          })
        )}
      </div>

      {/* Receipt Scalloped Edge Divider (matching mockup) */}
      <div
        aria-hidden="true"
        className="h-2.5 w-full shrink-0 bg-[#F6F5F0] relative overflow-hidden"
      >
        <div
          className="absolute inset-x-0 bottom-0 h-2.5"
          style={{
            backgroundImage:
              'radial-gradient(circle at 8px 0px, #F6F5F0 6px, #FCFBF8 6.5px)',
            backgroundSize: '16px 10px',
            backgroundRepeat: 'repeat-x',
          }}
        />
      </div>

      <CartSummaryFooter
        subtotal={subtotal}
        discountAmount={discountAmount}
        totalSavings={totalSavings}
        discountLabel={discount?.label}
        selectedCustomer={selectedCustomer}
        hasItems={items.length > 0}
        isRevision={Boolean(editingTransaction)}
        previousTotal={previousTotal}
        amountDue={amountDue}
        canCheckout={canCheckout}
        onOpenDiscountModal={onOpenDiscountModal}
        onOpenCustomerModal={onOpenCustomerModal}
        onOpenPayment={onOpenPayment}
      />
    </aside>
  );
}
