import { useState } from 'react';
import { AlertCircle, Percent } from 'lucide-react';
import { ModalShell } from '@/src/components/ModalShell';
import { useSettings } from '@/src/context/SettingsContext';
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
  const { discountPresets } = useSettings();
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
  const isManualBlocked =
    hasPendingCostItem || (numericManual > 0 && !manualGuard.allowed);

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
    <ModalShell
      title="Diskon Transaksi"
      subtitle={`Subtotal belanja: ${formatRupiah(baseTotals.subtotal)}${
        userRole === 'kasir'
          ? ' · Batas Kasir maks. 10%'
          : userRole === 'owner'
            ? ' · Mode Owner'
            : ' · Mode Admin'
      }`}
      icon={<Percent className="w-5 h-5" aria-hidden="true" />}
      size="md"
      onClose={onClose}
      bodyClassName="space-y-5"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {currentDiscount ? (
            <button
              type="button"
              onClick={() => {
                onApplyDiscount(null);
                onClose();
              }}
              className="h-11 px-4 rounded-full border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Hapus Diskon
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-full border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#ECEEE9] text-[#435B4D] font-semibold text-xs sm:text-sm cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isManualBlocked}
              onClick={handleManualApply}
              className={`h-11 px-5 sm:px-6 rounded-full font-bold text-xs sm:text-sm transition-colors ${
                isManualBlocked
                  ? 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
                  : 'bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] cursor-pointer'
              }`}
            >
              Terapkan Diskon
            </button>
          </div>
        </div>
      }
    >
      {hasPendingCostItem && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Diskon dikunci karena ada barang yang harga modalnya belum diatur Admin.</span>
        </div>
      )}
      {/* Quick Presets from StoreContext with Proportional Margin Guard */}
      <div>
        <p className="text-xs font-bold text-[#435B4D] mb-2">
          Pilihan Cepat
        </p>
        {activePresets.length === 0 ? (
          <p className="text-xs text-[#6F866C] rounded-2xl bg-[#F6F5F0]/80 border border-[#ECEFE9] px-3.5 py-3">
            Tidak ada preset diskon aktif. Atur preset di menu Pengaturan &amp; Pengguna.
          </p>
        ) : (
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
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
                  className={`min-h-[52px] px-3.5 py-2 rounded-2xl border text-left transition-colors ${
                    isDisabled
                      ? 'bg-[#ECEEE9] border-[#D6DDD7] text-[#6F866C]/70 cursor-not-allowed'
                      : 'border-[#DFE5DC] bg-[#F6F5F0]/80 hover:bg-[#EAF3E7] hover:border-[#84AF78] text-[#1C342C] cursor-pointer'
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
      <div className="pt-4 border-t border-[#ECEFE9] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#435B4D]">
            Input Diskon Manual
          </p>
          {userRole === 'kasir' && (
            <span className="text-[11px] font-semibold text-[#506F57]">
              Maksimal 10% untuk Kasir
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#F6F5F0] border border-[#DFE5DC]">
          <button
            type="button"
            onClick={() => {
              setManualType('amount');
              setErrorMsg('');
            }}
            className={`h-9 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              manualType === 'amount'
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'text-[#435B4D] hover:bg-[#EAF3E7]/70'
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
            className={`h-9 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              manualType === 'percent'
                ? 'bg-[#1C342C] text-[#FCFBF8]'
                : 'text-[#435B4D] hover:bg-[#EAF3E7]/70'
            }`}
          >
            Persentase (%)
          </button>
        </div>

        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-[#526B65]">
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
            className="w-full h-11 pl-11 pr-4 rounded-full border border-[#D4DDD1] bg-[#FCFBF8] text-sm sm:text-base font-bold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
          />
        </div>

        {/* Live Final Total Preview */}
        <div
          className={`rounded-2xl border px-4 py-3 space-y-1 text-xs tabular-nums ${
            isManualBlocked
              ? 'bg-red-50 border-red-200'
              : 'bg-[#F6F5F0]/80 border-[#ECEFE9]'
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
          <div className="pt-1.5 mt-1 border-t border-dashed border-[#DFE5DC] flex items-center justify-between text-sm font-extrabold text-[#1C342C]">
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
            className="flex items-start gap-2 rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
