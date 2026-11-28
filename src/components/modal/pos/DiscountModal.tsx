import { useState } from 'react';
import { AlertCircle, Percent, X } from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import type { UserRole } from '@/src/types/auth';
import type { CartDiscount, CartItem } from '@/src/types/pos';
import {
  calculateCartTotals,
  evaluateCartDiscountGuard,
  formatRupiah,
} from '@/src/utils/posHelpers';

interface DiscountModalProps {
  items: CartItem[];
  currentDiscount: CartDiscount | null;
  userRole: UserRole;
  onClose: () => void;
  onApplyDiscount: (discount: CartDiscount | null) => void;
}

export function DiscountModal({
  items,
  currentDiscount,
  userRole,
  onClose,
  onApplyDiscount,
}: DiscountModalProps) {
  const { discountPresets } = useStore();
  const activePresets = discountPresets.filter((p) => p.isActive);

  const [manualType, setManualType] = useState<'amount' | 'percent'>(
    currentDiscount?.type ?? 'amount'
  );
  const [manualValue, setManualValue] = useState<string>(
    currentDiscount ? String(currentDiscount.value) : ''
  );
  const [errorMsg, setErrorMsg] = useState('');

  const baseTotals = calculateCartTotals(items, null);
  const hasPendingCostItem = items.some((item) => item.isPendingCost);

  // Live preview based on manual input (or fallback to current discount)
  const numericManual = Number(manualValue.replace(/[^\d.]/g, '')) || 0;
  const previewCandidate: CartDiscount | null =
    numericManual > 0
      ? {
          type: manualType,
          value:
            manualType === 'percent' ? Math.min(100, numericManual) : numericManual,
          label:
            manualType === 'amount'
              ? `Diskon ${formatRupiah(numericManual)}`
              : `Diskon ${numericManual}%`,
        }
      : currentDiscount;

  const previewTotals = calculateCartTotals(items, previewCandidate);
  const manualGuard = evaluateCartDiscountGuard(
    items,
    numericManual > 0 ? previewCandidate : null,
    userRole
  );
  const isManualBlocked = numericManual > 0 && !manualGuard.allowed;

  const validateAndApply = (candidate: CartDiscount) => {
    const guard = evaluateCartDiscountGuard(items, candidate, userRole);
    if (!guard.allowed) {
      setErrorMsg(guard.reason);
      return;
    }
    setErrorMsg('');
    onApplyDiscount(candidate);
    onClose();
  };

  const handleManualApply = () => {
    if (!numericManual || numericManual <= 0) {
      setErrorMsg('Masukkan nilai diskon lebih dari 0.');
      return;
    }
    if (manualType === 'percent' && numericManual > 100) {
      setErrorMsg('Persentase diskon tidak boleh lebih dari 100%.');
      return;
    }

    const label =
      manualType === 'amount'
        ? `Diskon ${formatRupiah(numericManual)}`
        : `Diskon ${numericManual}%`;

    validateAndApply({
      type: manualType,
      value: numericManual,
      label,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="discount-modal-title"
    >
      <div className="w-full max-w-[480px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.28)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EAF3E7] text-[#506F57] flex items-center justify-center">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="discount-modal-title"
                className="text-lg font-bold text-[#1C342C]"
              >
                Diskon Transaksi
              </h2>
              <p className="text-xs text-[#526B65] tabular-nums">
                Subtotal belanja: {formatRupiah(baseTotals.subtotal)}
                {userRole === 'kasir' ? ' · Batas Kasir maks. 10%' : ' · Mode Admin'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {hasPendingCostItem && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs font-semibold text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Diskon transaksi dikunci karena ada barang di keranjang yang Harga Modalnya belum diatur Admin.
              </span>
            </div>
          )}

          {/* Quick Presets from StoreContext with Proportional Margin Guard */}
          <div>
            <p className="text-xs font-bold text-[#435B4D] mb-2">
              Pilihan Cepat
            </p>
            {activePresets.length === 0 ? (
              <p className="text-xs text-[#6F866C] rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] px-3.5 py-3">
                Tidak ada preset diskon aktif. Atur preset di menu Pengaturan &amp; Pengguna.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {activePresets.map((preset) => {
                  const candidate: CartDiscount = {
                    label: preset.label,
                    type: preset.type,
                    value: preset.value,
                  };
                  const sim = calculateCartTotals(items, candidate);
                  const guard = evaluateCartDiscountGuard(
                    items,
                    candidate,
                    userRole
                  );
                  const isDisabled = !guard.allowed || baseTotals.subtotal <= 0;

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => validateAndApply(candidate)}
                      className={`min-h-[52px] px-3 py-2 rounded-xl border text-left transition-colors ${
                        isDisabled
                          ? 'bg-[#ECEEE9] border-[#D6DDD7] text-[#6F866C]/70 cursor-not-allowed'
                          : 'border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#84AF78] text-[#1C342C] cursor-pointer'
                      }`}
                    >
                      <span className="block text-xs font-bold truncate">
                        {preset.label}
                      </span>
                      <span className="block text-[11px] font-medium tabular-nums opacity-85 truncate">
                        {isDisabled
                          ? guard.exceedsKasirCap
                            ? 'Melebihi batas 10% Kasir'
                            : 'Diskon melebihi batas toko'
                          : `Akhir: ${formatRupiah(sim.total)}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Manual Rp / % */}
          <div className="pt-4 border-t border-[#E8ECE5] space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#435B4D]">
                Input Diskon Manual
              </p>
              {userRole === 'kasir' && (
                <span className="text-[11px] font-semibold text-[#506F57]">
                  Maksimal 10% untuk Kasir
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EFEFE8] border border-[#DFE5DC]">
              <button
                type="button"
                onClick={() => {
                  setManualType('amount');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  manualType === 'amount'
                    ? 'bg-[#1C342C] text-[#FCFBF8]'
                    : 'text-[#435B4D]'
                }`}
              >
                Nominal (Rp)
              </button>
              <button
                type="button"
                onClick={() => {
                  setManualType('percent');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  manualType === 'percent'
                    ? 'bg-[#1C342C] text-[#FCFBF8]'
                    : 'text-[#435B4D]'
                }`}
              >
                Persentase (%)
              </button>
            </div>

            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#526B65]">
                {manualType === 'amount' ? 'Rp' : '%'}
              </span>
              <input
                type="number"
                min="0"
                value={manualValue}
                onChange={(e) => {
                  setManualValue(e.target.value);
                  setErrorMsg('');
                }}
                placeholder={
                  manualType === 'amount' ? 'Contoh: 5000' : 'Contoh: 5'
                }
                className="w-full min-h-[46px] pl-11 pr-4 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-base font-bold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
              />
            </div>

            {/* Live Final Total Preview */}
            <div
              className={`rounded-xl border px-4 py-3 space-y-1 text-xs tabular-nums ${
                isManualBlocked
                  ? 'bg-red-50 border-red-200'
                  : 'bg-[#F6F5F0] border-[#DFE5DC]'
              }`}
            >
              <div className="flex items-center justify-between text-[#526B65]">
                <span>Subtotal Awal</span>
                <span className="font-semibold text-[#1C342C]">
                  {formatRupiah(baseTotals.subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#526B65]">
                <span>Potongan Diskon</span>
                <span className="font-semibold text-[#506F57]">
                  - {formatRupiah(previewTotals.discountAmount)}
                  {numericManual > 0 && baseTotals.subtotal > 0
                    ? ` (${manualGuard.effectivePercent.toFixed(1)}%)`
                    : ''}
                </span>
              </div>
              <div className="pt-1.5 mt-1 border-t border-[#DFE5DC] flex items-center justify-between text-sm font-extrabold text-[#1C342C]">
                <span>Pratinjau Total Akhir</span>
                <span>{formatRupiah(previewTotals.total)}</span>
              </div>
              {isManualBlocked && (
                <p className="pt-1 text-[11px] font-bold text-red-700">
                  {manualGuard.reason}
                </p>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex items-center justify-between gap-3">
          {currentDiscount ? (
            <button
              type="button"
              onClick={() => {
                onApplyDiscount(null);
                onClose();
              }}
              className="min-h-[46px] px-4 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-sm font-semibold cursor-pointer"
            >
              Hapus Diskon
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-4 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-[#435B4D] font-semibold text-sm cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isManualBlocked}
              onClick={handleManualApply}
              className={`min-h-[46px] px-6 rounded-xl font-bold text-sm transition-colors ${
                isManualBlocked
                  ? 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
                  : 'bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] cursor-pointer'
              }`}
            >
              Terapkan Diskon
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
