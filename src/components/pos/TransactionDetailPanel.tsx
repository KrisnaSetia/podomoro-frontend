import { PlusCircle, Printer, RotateCcw } from 'lucide-react';
import { getBranchById } from '@/src/data/accounts';
import type { Transaction } from '@/src/types/pos';
import {
  formatCartItemRateLabel,
  formatRupiah,
  formatWeightKg,
} from '@/src/utils/posHelpers';

interface TransactionDetailPanelProps {
  transaction: Transaction | null;
  getStatusLabel: (trx: Transaction) => string;
  getStatusClass: (trx: Transaction) => string;
  onReprintReceipt: (trx: Transaction) => void;
  onEditAddItems: (trx: Transaction) => void;
  onOpenReturnModal: (trx: Transaction) => void;
}

export function TransactionDetailPanel({
  transaction,
  getStatusLabel,
  getStatusClass,
  onReprintReceipt,
  onEditAddItems,
  onOpenReturnModal,
}: TransactionDetailPanelProps) {
  return (
    <section className="flex-1 lg:h-full lg:overflow-y-auto p-4 sm:p-6">
      {!transaction ? (
        <div className="h-full flex items-center justify-center text-[#6F866C] text-sm">
          Pilih salah satu transaksi di sebelah kiri untuk melihat detail nota.
        </div>
      ) : (
        <div className="max-w-[780px] mx-auto space-y-5">
          <div className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_8px_24px_-12px_rgba(28,52,44,0.1)] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E8ECE5]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-[#1C342C] tabular-nums">
                    {transaction.receiptNumber}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EFEFE8] border border-[#DFE5DC] text-[#435B4D] text-xs font-semibold">
                    {getBranchById(transaction.branchId).name}
                  </span>
                  <span
                    className={`px-3 py-0.5 rounded-full border text-xs font-bold ${getStatusClass(
                      transaction
                    )}`}
                  >
                    {getStatusLabel(transaction)}
                  </span>
                  {transaction.revisionCount > 1 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#1C342C] text-[#FCFBF8] text-xs font-bold">
                      REVISI KE-{transaction.revisionCount}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm text-[#526B65]">
                  {transaction.createdAt} · Kasir:{' '}
                  <span className="font-semibold text-[#1C342C]">
                    {transaction.cashierName}
                  </span>{' '}
                  · Pelanggan:{' '}
                  <span className="font-semibold text-[#1C342C]">
                    {transaction.customer
                      ? `${transaction.customer.name} (${transaction.customer.type})`
                      : 'Pelanggan Umum'}
                  </span>
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs font-medium text-[#6F866C]">
                  Total Transaksi
                </p>
                <p className="text-2xl font-extrabold text-[#1C342C] tabular-nums">
                  {formatRupiah(transaction.total)}
                </p>
              </div>
            </div>

            {/* 3 Side-by-Side Action Buttons */}
            <div className="py-4 border-b border-[#E8ECE5] grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => onReprintReceipt(transaction)}
                className="min-h-[48px] px-4 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>Cetak Struk</span>
              </button>

              <button
                type="button"
                disabled={transaction.status === 'void'}
                onClick={() => onEditAddItems(transaction)}
                className={`min-h-[48px] px-4 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                  transaction.status === 'void'
                    ? 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
                    : 'bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] cursor-pointer'
                }`}
              >
                <PlusCircle className="w-4 h-4 shrink-0" />
                <span>Tambah Barang</span>
              </button>

              <button
                type="button"
                disabled={transaction.status === 'void'}
                onClick={() => onOpenReturnModal(transaction)}
                className={`min-h-[48px] px-4 rounded-xl border font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                  transaction.status === 'void'
                    ? 'bg-[#ECEEE9] border-[#D6DDD7] text-[#6F866C] cursor-not-allowed'
                    : 'bg-[#FCFBF8] border-red-200 text-red-700 hover:bg-red-50 cursor-pointer'
                }`}
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Retur / Void</span>
              </button>
            </div>

            {/* Item Table with Conversion & Harga Nego Badge */}
            <div className="mt-4">
              <p className="text-xs font-bold text-[#6F866C] mb-2.5">
                Rincian Barang ({transaction.items.length} baris)
              </p>
              <div className="divide-y divide-[#ECEFE9] border border-[#DFE5DC] rounded-xl overflow-hidden bg-[#FCFBF8]">
                {transaction.items.map((item) => {
                  const isReturned = Boolean(item.returnedQty);
                  const lineSubtotal = Math.round(item.qty * item.unitPrice);

                  const hasNegotiatedPack = Boolean(
                    item.isNegotiated &&
                      item.negotiatedPackQty &&
                      item.negotiatedPackPrice &&
                      (item.isBulk || item.negotiatedPackQty > 1)
                  );
                  const qtyLabel = item.isBulk
                    ? formatWeightKg(item.qty)
                    : `${item.qty} ${item.unitLabel}`;

                  return (
                    <div
                      key={item.id}
                      className={`px-4 py-3 flex items-center justify-between gap-4 ${
                        isReturned ? 'bg-red-50/40 line-through opacity-65' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-[#1C342C]">
                            {item.name}
                          </p>
                          {item.isNegotiated && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold no-underline">
                              Harga Nego / Seadanya
                            </span>
                          )}
                          {item.isCustom && (
                            <span className="px-2 py-0.5 rounded-md bg-[#E5EDF0] text-[#435B4D] text-[11px] font-semibold no-underline">
                              Custom
                            </span>
                          )}
                          {isReturned && (
                            <span className="text-xs font-bold text-red-700 no-underline">
                              (Diretur)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#526B65] tabular-nums mt-0.5">
                          {hasNegotiatedPack
                            ? `${qtyLabel} (${formatCartItemRateLabel(item)})`
                            : `${qtyLabel} × ${formatRupiah(item.unitPrice)}`}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-[#1C342C] tabular-nums shrink-0">
                        {formatRupiah(lineSubtotal)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Payment Summary */}
            <div className="mt-5 pt-4 border-t border-[#E8ECE5] grid grid-cols-2 gap-4 text-sm">
              <div className="space-y-1.5 text-[#526B65]">
                <p>
                  Metode Pembayaran:{' '}
                  <span className="font-bold text-[#1C342C]">
                    {transaction.paymentMethod === 'tunai'
                      ? 'Tunai'
                      : transaction.paymentMethod === 'transfer_qris'
                      ? `Transfer / QRIS (${transaction.referenceNumber ?? '-'})`
                      : 'Tempo / DP'}
                  </span>
                </p>
                <p className="tabular-nums">
                  Dibayar:{' '}
                  <span className="font-bold text-[#1C342C]">
                    {formatRupiah(transaction.amountPaid)}
                  </span>
                </p>
                {transaction.changeAmount > 0 && (
                  <p className="tabular-nums">
                    Kembalian:{' '}
                    <span className="font-bold text-[#1C342C]">
                      {formatRupiah(transaction.changeAmount)}
                    </span>
                  </p>
                )}
                {transaction.remainingDebt > 0 && (
                  <p className="tabular-nums">
                    Sisa Piutang:{' '}
                    <span className="font-bold text-amber-800">
                      {formatRupiah(transaction.remainingDebt)}
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5 text-right tabular-nums">
                <p className="text-[#526B65]">
                  Subtotal:{' '}
                  <span className="font-semibold text-[#1C342C]">
                    {formatRupiah(transaction.subtotal)}
                  </span>
                </p>
                <p className="text-[#526B65]">
                  Diskon:{' '}
                  <span className="font-semibold text-[#506F57]">
                    {transaction.discountAmount > 0
                      ? `- ${formatRupiah(transaction.discountAmount)}`
                      : 'Rp 0'}
                  </span>
                </p>
                <p className="text-base font-extrabold text-[#1C342C]">
                  Total Akhir: {formatRupiah(transaction.total)}
                </p>
              </div>
            </div>

            {transaction.returns && transaction.returns.length > 0 && (
              <div className="mt-5 pt-4 border-t border-[#E8ECE5] space-y-2">
                <p className="text-xs font-bold text-red-700">
                  Catatan Retur / Void
                </p>
                {transaction.returns.map((ret) => (
                  <div
                    key={ret.id}
                    className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-900 space-y-0.5"
                  >
                    <p className="font-bold">
                      {ret.isFullVoid ? 'Void Penuh' : 'Retur Sebagian'} ·{' '}
                      {ret.createdAt} · Oleh: {ret.cashierName}
                    </p>
                    <p>Alasan: {ret.reason}</p>
                    <p>
                      Item: {ret.itemNames.join(', ')} (Nilai kembali:{' '}
                      {formatRupiah(ret.refundAmount)})
                    </p>
                    <p className="text-[11px] font-semibold">
                      Status Stok:{' '}
                      {ret.isResellable === false
                        ? 'Rusak / Tidak dikembalikan ke stok'
                        : 'Layak jual (Stok cabang dikembalikan)'}
                      {ret.debtReducedAmount && ret.debtReducedAmount > 0
                        ? ` · Piutang dikurangi ${formatRupiah(ret.debtReducedAmount)}`
                        : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
