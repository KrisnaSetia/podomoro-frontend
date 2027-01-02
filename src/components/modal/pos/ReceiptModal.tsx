import { useState } from 'react';
import { Check, Printer, X } from 'lucide-react';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import {
  printTransactionReceipt,
  usePosHardware,
} from '@/src/services/posHardwareService';
import type { CartItem, Transaction } from '@/src/types/pos';
import {
  formatCartItemQtyLabel,
  formatCartItemRateLabel,
  formatRupiah,
  isNominalBulkItem,
} from '@/src/utils/posHelpers';

function getBaseBrandName(item: CartItem): string {
  const variant = item.variantName?.trim();
  if (!variant) return item.name;
  const suffix = ` - ${variant}`;
  if (item.name.toLowerCase().endsWith(suffix.toLowerCase())) {
    return item.name.slice(0, item.name.length - suffix.length).trim();
  }
  return item.name;
}

type ReceiptRenderGroup =
  | { kind: 'single'; item: CartItem }
  | {
      kind: 'variant_group';
      key: string;
      brandName: string;
      items: CartItem[];
    };

function buildReceiptRenderGroups(items: CartItem[]): ReceiptRenderGroup[] {
  const groups: ReceiptRenderGroup[] = [];
  const variantGroupIndex = new Map<string, number>();

  for (const item of items) {
    const variant = item.variantName?.trim();
    if (!variant) {
      groups.push({ kind: 'single', item });
      continue;
    }

    const brandName = getBaseBrandName(item);
    const groupKey = `${item.productId ?? 'custom'}::${brandName.toLowerCase()}`;
    const existingIdx = variantGroupIndex.get(groupKey);
    if (existingIdx !== undefined) {
      const target = groups[existingIdx];
      if (target.kind === 'variant_group') {
        target.items.push(item);
      }
    } else {
      variantGroupIndex.set(groupKey, groups.length);
      groups.push({
        kind: 'variant_group',
        key: groupKey,
        brandName,
        items: [item],
      });
    }
  }

  return groups;
}

interface ReceiptModalProps {
  transaction: Transaction;
  bannerLabel?: string; // e.g., 'SALINAN CETAK ULANG' or 'REVISI KE-2'
  onClose: () => void;
}

export function ReceiptModal({
  transaction,
  bannerLabel,
  onClose,
}: ReceiptModalProps) {
  const { branchSettings, storeProfile, getBranchInfo } = useSettings();
  const { showToast } = useUiFeedback();
  const { printerConnected, printerBusy } = usePosHardware();
  const [printedNotice, setPrintedNotice] = useState(false);

  const branchInfo = getBranchInfo(transaction.branchId);
  const currentBranchSettings = branchSettings[transaction.branchId];
  const paperSize = currentBranchSettings?.receiptPaperSize ?? '58mm';
  const is80mm = paperSize === '80mm';

  const methodLabel =
    transaction.paymentMethod === 'tunai' ? 'Tunai' : 'Transfer / QRIS';

  const effectiveBanner =
    bannerLabel ??
    (transaction.revisionCount > 1
      ? `REVISI KE-${transaction.revisionCount}`
      : undefined);

  const handlePrint = async () => {
    if (printerBusy) return;
    if (!printerConnected) {
      showToast(
        'error',
        `Printer thermal ${branchInfo.name} belum terhubung. Hubungkan printer USB / Serial melalui Pengaturan Perangkat di bar atas POS.`
      );
      return;
    }
    try {
      await printTransactionReceipt({
        transaction,
        storeName: storeProfile.storeName,
        branchInfo,
        paperSize,
        headerNote: currentBranchSettings?.receiptHeaderNote,
        footerNote: currentBranchSettings?.receiptFooterNote,
        bannerLabel: effectiveBanner,
      });
      setPrintedNotice(true);
      showToast(
        'success',
        `Struk ${transaction.receiptNumber} (${paperSize}) dikirim ke printer thermal ${branchInfo.name}.`
      );
      setTimeout(() => setPrintedNotice(false), 2500);
    } catch (e) {
      showToast(
        'error',
        e instanceof Error
          ? e.message
          : `Gagal mencetak struk ke printer ${branchInfo.name}.`
      );
    }
  };

  return (
    <div
      className="receipt-modal-overlay fixed inset-0 z-50 bg-[#1C342C]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div
        className={`receipt-modal-card w-full ${
          is80mm ? 'max-w-[520px]' : 'max-w-[400px]'
        } bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.32)] overflow-hidden flex flex-col max-h-[90vh]`}
      >
        {/* Header */}
        <div className="no-print shrink-0 px-5 py-3.5 border-b border-[#DFE5DC] flex items-center justify-between">
          <h2
            id="receipt-modal-title"
            className="text-base font-bold text-[#1C342C]"
          >
            Pratinjau Struk Thermal {paperSize}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup struk"
            className="w-9 h-9 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thermal Paper Preview */}
        <div className="receipt-preview-scroll flex-1 min-h-0 p-5 overflow-y-auto bg-[#EFEFE8] flex justify-center items-start">
          <div
            id="thermal-receipt-print"
            className={`thermal-receipt-sheet ${
              is80mm
                ? 'thermal-80mm w-[380px] sm:w-[420px] px-6 text-[13px]'
                : 'thermal-58mm w-[296px] px-4 text-[12px]'
            } h-auto shrink-0 bg-[#FCFBF8] text-[#1C342C] border border-[#DFE5DC] shadow-sm pt-5 pb-7 font-mono leading-relaxed transition-all`}
          >
            {effectiveBanner && (
              <div className="mb-3 py-1 px-2 border border-dashed border-[#1C342C] text-center font-bold text-[11px] tracking-wider">
                *** {effectiveBanner} ***
              </div>
            )}

            <div className="text-center pb-3 border-b border-dashed border-[#6F866C]">
              {storeProfile.logoUrl && (
                <img
                  src={storeProfile.logoUrl}
                  alt={storeProfile.storeName}
                  className="w-10 h-10 mx-auto mb-1.5 rounded-lg object-cover border border-[#DFE5DC]"
                />
              )}
              <p className="text-[15px] font-extrabold tracking-wide">
                {storeProfile.storeName}
              </p>
              <p className="text-[11px] font-semibold">
                {transaction.branchName ?? branchInfo.name}
              </p>
              <p className="text-[10px] text-[#526B65]">{branchInfo.address}</p>
              {currentBranchSettings?.receiptHeaderNote && (
                <p className="text-[10px] text-[#435B4D] mt-0.5">
                  {currentBranchSettings.receiptHeaderNote}
                </p>
              )}
            </div>

            <div className="py-2.5 border-b border-dashed border-[#6F866C] text-[11px] space-y-0.5">
              <div className="flex justify-between">
                <span>No. Nota</span>
                <span className="font-bold">{transaction.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Tanggal</span>
                <span>{transaction.createdAt}</span>
              </div>
              <div className="flex justify-between">
                <span>Kasir</span>
                <span className="font-semibold">{transaction.cashierName}</span>
              </div>
              {transaction.loggedInCashierName &&
                transaction.loggedInCashierName !== transaction.cashierName && (
                  <div className="flex justify-between">
                    <span>Akun Login</span>
                    <span>{transaction.loggedInCashierName}</span>
                  </div>
                )}
              <div className="flex justify-between">
                <span>Pelanggan</span>
                <span>
                  {transaction.customer ? transaction.customer.name : 'Umum'}
                </span>
              </div>
            </div>

            {/* Items with Variant Grouping & Negotiated Tag */}
            <div className="py-2.5 border-b border-dashed border-[#6F866C] space-y-2">
              {buildReceiptRenderGroups(transaction.items).map((group) => {
                if (group.kind === 'variant_group') {
                  const groupTotal = group.items.reduce(
                    (sum, it) => sum + Math.round(it.qty * it.unitPrice),
                    0
                  );
                  const allSameUnit =
                    !group.items.some((it) => it.isBulk) &&
                    group.items.every(
                      (it) => it.unitLabel === group.items[0].unitLabel
                    );
                  const totalQtySummary = allSameUnit
                    ? formatCartItemQtyLabel({
                        qty: group.items.reduce((s, it) => s + it.qty, 0),
                        unitLabel: group.items[0].unitLabel,
                        isBulk: false,
                      })
                    : group.items.map((it) => formatCartItemQtyLabel(it)).join(', ');

                  return (
                    <div key={group.key} className="space-y-0.5">
                      <p className="font-bold text-[11.5px] leading-tight">
                        {group.brandName}
                      </p>
                      <div className="flex justify-between text-[11px] text-[#435B4D] tabular-nums">
                        <span>{totalQtySummary}</span>
                        <span className="font-semibold text-[#1C342C]">
                          {formatRupiah(groupTotal)}
                        </span>
                      </div>
                      <div className="pl-2 space-y-0.5 pt-0.5">
                        {group.items.map((vItem) => {
                          const qtyLabel = formatCartItemQtyLabel(vItem);
                          const isNominal = isNominalBulkItem(vItem);
                          const vLineTotal = isNominal && vItem.nominalAmount
                            ? Math.round(vItem.nominalAmount)
                            : Math.round(vItem.qty * vItem.unitPrice);
                          const hasNegotiatedPack = Boolean(
                            vItem.isNegotiated &&
                              vItem.negotiatedPackQty &&
                              vItem.negotiatedPackPrice &&
                              (vItem.isBulk || vItem.negotiatedPackQty > 1)
                          );

                          return (
                            <div key={vItem.id}>
                              <div className="flex justify-between text-[10.5px] text-[#435B4D] tabular-nums">
                                <span>- {vItem.variantName}</span>
                                <span className="text-[#526B65]">
                                  {isNominal
                                    ? `${qtyLabel} (${formatRupiah(vLineTotal)})`
                                    : hasNegotiatedPack
                                    ? `${qtyLabel} (${formatCartItemRateLabel(vItem)})`
                                    : `${qtyLabel} x ${Math.round(vItem.unitPrice).toLocaleString('id-ID')}`}
                                </span>
                              </div>
                              {vItem.isNegotiated && (
                                <p className="pl-2 text-[10px] font-semibold text-[#435B4D]">
                                  [Harga Nego / Seadanya]
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                const item = group.item;
                const isNominal = isNominalBulkItem(item);
                const lineTotal = isNominal && item.nominalAmount
                  ? Math.round(item.nominalAmount)
                  : Math.round(item.qty * item.unitPrice);
                const qtyLabel = formatCartItemQtyLabel(item);

                const hasNegotiatedPack = Boolean(
                  item.isNegotiated &&
                    item.negotiatedPackQty &&
                    item.negotiatedPackPrice &&
                    (item.isBulk || item.negotiatedPackQty > 1)
                );

                return (
                  <div key={item.id}>
                    <p className="font-bold text-[11.5px] leading-tight">
                      {item.name}
                    </p>
                    <div className="flex justify-between text-[11px] text-[#435B4D] tabular-nums">
                      <span>
                        {isNominal
                          ? qtyLabel
                          : hasNegotiatedPack
                          ? `${qtyLabel} (${formatCartItemRateLabel(item)})`
                          : `${qtyLabel} x ${Math.round(item.unitPrice).toLocaleString('id-ID')}`}
                      </span>
                      <span className="font-semibold text-[#1C342C]">
                        {lineTotal.toLocaleString('id-ID')}
                      </span>
                    </div>
                    {item.isNegotiated && (
                      <p className="text-[10px] font-semibold text-[#435B4D]">
                        [Harga Nego / Seadanya]
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Totals */}
            <div className="py-2.5 border-b border-dashed border-[#6F866C] space-y-1 text-[11.5px] tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatRupiah(transaction.subtotal)}</span>
              </div>
              {transaction.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span>Diskon</span>
                  <span>- {formatRupiah(transaction.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-extrabold text-[13px] pt-1">
                <span>TOTAL</span>
                <span>{formatRupiah(transaction.total)}</span>
              </div>
            </div>

            {/* Payment Details */}
            <div className="py-2.5 border-b border-dashed border-[#6F866C] space-y-1 text-[11px] tabular-nums">
              <div className="flex justify-between">
                <span>Metode</span>
                <span className="font-semibold">{methodLabel}</span>
              </div>
              {transaction.referenceNumber && (
                <div className="flex justify-between">
                  <span>No. Ref</span>
                  <span>{transaction.referenceNumber}</span>
                </div>
              )}
              {transaction.revisionCount > 1 &&
                transaction.revisionPreviousTotal !== undefined &&
                transaction.revisionAdditionalDue !== undefined && (
                  <>
                    <div className="flex justify-between text-[#526B65]">
                      <span>Total Nota Lama</span>
                      <span>{formatRupiah(transaction.revisionPreviousTotal)}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Selisih Tambahan</span>
                      <span>{formatRupiah(transaction.revisionAdditionalDue)}</span>
                    </div>
                  </>
                )}
              <div className="flex justify-between">
                <span>
                  {transaction.revisionCount > 1 &&
                  transaction.revisionAdditionalPaid !== undefined
                    ? 'Bayar Tambahan'
                    : 'Bayar'}
                </span>
                <span>
                  {formatRupiah(
                    transaction.revisionCount > 1 &&
                      transaction.revisionAdditionalPaid !== undefined
                      ? transaction.revisionAdditionalPaid
                      : transaction.amountPaid
                  )}
                </span>
              </div>
              {transaction.changeAmount > 0 && (
                <div className="flex justify-between font-bold">
                  <span>Kembalian</span>
                  <span>{formatRupiah(transaction.changeAmount)}</span>
                </div>
              )}
              {transaction.totalSavings > 0 && (
                <div className="flex justify-between pt-1 text-[#506F57] font-semibold">
                  <span>Anda Hemat</span>
                  <span>{formatRupiah(transaction.totalSavings)}</span>
                </div>
              )}
            </div>

            <div className="pt-3 text-center text-[10.5px] text-[#526B65]">
              {currentBranchSettings?.receiptFooterNote ? (
                <p>{currentBranchSettings.receiptFooterNote}</p>
              ) : (
                <>
                  <p>Terima kasih telah berbelanja</p>
                  <p>di {storeProfile.storeName}</p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="no-print shrink-0 p-4 bg-[#FCFBF8] border-t border-[#DFE5DC] space-y-2.5">
          {printedNotice && (
            <div className="rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] px-3 py-2 text-xs font-semibold text-[#1C342C] flex items-center justify-center gap-1.5">
              <Check className="w-4 h-4 text-[#506F57]" />
              <span>Perintah cetak struk {paperSize} dikirim ke printer thermal.</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={printerBusy}
              onClick={() => void handlePrint()}
              className="min-h-[46px] px-4 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] disabled:opacity-60 disabled:cursor-not-allowed text-[#1C342C] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{printerBusy ? 'Mencetak…' : 'Cetak Struk'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-bold text-sm cursor-pointer"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
