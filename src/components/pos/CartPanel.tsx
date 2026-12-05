import { useEffect, useRef, useState } from 'react';
import { Clock, Percent, ShoppingBag, Trash2, User } from 'lucide-react';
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
    <aside className="w-[38%] min-w-[440px] max-w-[540px] h-full bg-[#FCFBF8] border-r border-[#DFE5DC] flex flex-col shrink-0">
      {/* Top Action Toolbar */}
      <div className="p-3.5 border-b border-[#DFE5DC] space-y-2.5 bg-[#FCFBF8]">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenCustomerModal}
            className={`min-h-[44px] px-3 rounded-xl border text-sm font-semibold inline-flex items-center justify-between gap-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
              selectedCustomer
                ? 'bg-[#EAF3E7] border-[#84AF78] text-[#1C342C]'
                : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7] hover:border-[#A9CD9E]'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <User className="w-4 h-4 shrink-0 text-[#506F57]" aria-hidden="true" />
              <span className="truncate">
                {selectedCustomer ? selectedCustomer.name : 'Pilih Pelanggan'}
              </span>
            </span>
            {selectedCustomer && (
              <span className="text-[11px] font-medium text-[#506F57] shrink-0">
                {selectedCustomer.type}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenDiscountModal}
            disabled={items.length === 0}
            className={`min-h-[44px] px-3 rounded-xl border text-sm font-semibold inline-flex items-center justify-between gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
              items.length === 0
                ? 'bg-[#F6F5F0] border-[#E8ECE5] text-[#6F866C]/50 cursor-not-allowed'
                : discount
                ? 'bg-[#EAF3E7] border-[#84AF78] text-[#1C342C] cursor-pointer'
                : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] cursor-pointer'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Percent className="w-4 h-4 shrink-0 text-[#506F57]" aria-hidden="true" />
              <span className="truncate">
                {discount ? discount.label : 'Diskon'}
              </span>
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 relative">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={onHoldCart}
              disabled={items.length === 0 || Boolean(editingTransaction)}
              className={`flex-1 min-h-[44px] px-3 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
                items.length === 0 || Boolean(editingTransaction)
                  ? 'bg-[#F6F5F0] border-[#E8ECE5] text-[#6F866C]/50 cursor-not-allowed'
                  : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] cursor-pointer'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tahan</span>
            </button>

            {heldCarts.length > 0 && !editingTransaction && (
              <button
                type="button"
                onClick={() => setShowHeldList((prev) => !prev)}
                className="min-h-[44px] px-3 rounded-xl bg-[#1C342C] text-[#FCFBF8] hover:bg-[#27443A] text-xs font-bold tabular-nums inline-flex items-center justify-center transition-colors cursor-pointer"
                title="Lihat transaksi ditahan"
              >
                {heldCarts.length}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={editingTransaction ? onCancelEditRevision : onClearCart}
            disabled={items.length === 0 && !editingTransaction}
            className={`min-h-[44px] px-3 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
              items.length === 0 && !editingTransaction
                ? 'bg-[#F6F5F0] border-[#E8ECE5] text-[#6F866C]/50 cursor-not-allowed'
                : 'bg-[#FCFBF8] border-[#DFE5DC] text-red-700 hover:bg-red-50 hover:border-red-200 cursor-pointer'
            }`}
          >
            <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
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
                Item lama terkunci. Pilih barang tambahan di katalog kanan.
              </p>
            </div>
            <span className="text-[11px] font-bold text-[#1C342C] bg-[#FCFBF8] border border-[#A9CD9E] px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
              Revisi ke-{editingTransaction.revisionCount + 1}
            </span>
          </div>
        )}
      </div>

      {/* Scrollable Cart Items */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#F6F5F0]/55">
        {items.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10">
            <div className="w-14 h-14 rounded-2xl bg-[#EFEFE8] border border-[#DFE5DC] text-[#6F866C] flex items-center justify-center mb-3.5">
              <ShoppingBag className="w-7 h-7" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#1C342C]">
              Keranjang Belanja Masih Kosong
            </p>
            <p className="mt-1 text-xs text-[#6F866C] max-w-[240px] leading-relaxed">
              Pilih barang di katalog sebelah kanan atau gunakan tombol Custom untuk memasukkan nominal bebas.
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

      <CartSummaryFooter
        subtotal={subtotal}
        discountAmount={discountAmount}
        totalSavings={totalSavings}
        isRevision={Boolean(editingTransaction)}
        previousTotal={previousTotal}
        amountDue={amountDue}
        canCheckout={canCheckout}
        onOpenPayment={onOpenPayment}
      />
    </aside>
  );
}
