import { useState, type CSSProperties } from 'react';
import { Banknote, KeyRound, QrCode, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { PaymentMethod } from '@/src/types/pos';
import { formatRupiah, generateUuidV4 } from '@/src/utils/posHelpers';

interface PaymentModalProps {
  amountDue: number;
  isRevision: boolean;
  revisionLabel?: string;
  onClose: () => void;
  onCompletePayment: (payload: {
    paymentMethod: PaymentMethod;
    amountPaid: number;
    changeAmount: number;
    id: string;
    pin: string;
  }) => Promise<void>;
}

const RUPIAH_DENOMINATIONS = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];

function getSmartCashSuggestions(amountDue: number): number[] {
  const total = Math.max(0, Math.round(amountDue));
  if (total <= 0) {
    return [1000, 2000, 5000, 10000, 20000];
  }

  const candidates = new Set<number>();

  if (total < 1000) {
    for (const denom of RUPIAH_DENOMINATIONS) {
      if (denom > total) candidates.add(denom);
    }
    return Array.from(candidates)
      .sort((a, b) => a - b)
      .slice(0, 5);
  }

  if (total < 10000) {
    if (total % 1000 !== 0) {
      candidates.add(Math.ceil(total / 1000) * 1000);
    }
    for (const denom of RUPIAH_DENOMINATIONS) {
      if (denom > total) candidates.add(denom);
    }
    return Array.from(candidates)
      .sort((a, b) => a - b)
      .slice(0, 5);
  }

  if (total % 1000 !== 0) {
    candidates.add(Math.ceil(total / 1000) * 1000);
  }

  const next5k = Math.ceil((total + 1) / 5000) * 5000;
  candidates.add(next5k);

  const next10k = Math.ceil((total + 1) / 10000) * 10000;
  candidates.add(next10k);

  const next50k = Math.ceil((total + 1) / 50000) * 50000;
  candidates.add(next50k);

  const next100k = Math.ceil((total + 1) / 100000) * 100000;
  candidates.add(next100k);

  if (candidates.size < 4 && total < 50000) {
    candidates.add(next10k + 10000);
  }
  if (candidates.size < 4) {
    candidates.add(next50k + 50000);
  }
  if (candidates.size < 4) {
    candidates.add(next100k + 50000);
  }
  if (candidates.size < 4) {
    candidates.add(next100k + 100000);
  }

  return Array.from(candidates)
    .filter((value) => value > total)
    .sort((a, b) => a - b)
    .slice(0, 5);
}

export function PaymentModal({
  amountDue,
  isRevision,
  revisionLabel,
  onClose,
  onCompletePayment,
}: PaymentModalProps) {
  const { showToast } = useUiFeedback();

  const [cashInput, setCashInput] = useState<string>('');
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');

  const parsedCash = Number(cashInput.replace(/\D/g, '')) || 0;

  const [id] = useState(() => generateUuidV4());
  const [submitting, setSubmitting] = useState(false);
  const isPinValid = /^\d{4,6}$/.test(pinInput);

  const cashShortage = Math.max(0, amountDue - parsedCash);
  const cashChange = Math.max(0, parsedCash - amountDue);

  const canFinish = !submitting && parsedCash >= amountDue && isPinValid;

  const smartCashSuggestions = getSmartCashSuggestions(amountDue);

  const handleSelectQuickCash = (amount: number) => {
    setCashInput(String(amount));
  };

  const handleSubmit = async () => {
    if (!canFinish) return;
    setSubmitting(true);
    try {
      await onCompletePayment({
        id,
        paymentMethod: 'tunai',
        amountPaid: parsedCash,
        changeAmount: cashChange,
        pin: pinInput,
      });
    } catch (e) {
      const message =
        e instanceof Error ? e.message : 'Pembayaran gagal. Periksa riwayat sebelum mencoba lagi.';
      setPinError(message);
      setPinInput('');
      showToast('error', message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14, ease: 'easeOut' }}
      className="fixed inset-0 z-50 bg-[#1C342C]/45 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className="w-full max-w-[540px] max-h-[90dvh] bg-[#FCFBF8] rounded-3xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.28)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#1C342C] text-[#FCFBF8] flex items-center justify-between gap-4 shrink-0">
          <div>
            <p className="text-xs font-medium text-[#A9CD9E]">
              {isRevision ? `Pembayaran Selisih (${revisionLabel})` : 'Total Tagihan Pembayaran'}
            </p>
            <h2
              id="payment-modal-title"
              className="text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight"
            >
              {formatRupiah(amountDue)}
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup pembayaran"
            className="w-9 h-9 rounded-full bg-[#FCFBF8]/10 hover:bg-[#FCFBF8]/20 text-[#FCFBF8] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Method Tabs */}
        <div className="px-5 sm:px-6 pt-4 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#F6F5F0] border border-[#DFE5DC]">
            <button
              type="button"
              aria-pressed="true"
              className="h-10 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 bg-[#1C342C] text-[#FCFBF8]"
            >
              <Banknote className="w-4 h-4 shrink-0" />
              <span>Tunai</span>
            </button>
            <button
              type="button"
              disabled
              aria-disabled="true"
              title="Transfer / QRIS belum tersedia"
              className="h-10 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1 text-[#647464] cursor-not-allowed"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>
                Transfer / QRIS<span className="block font-medium text-[10px]">Belum tersedia</span>
              </span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 flex-1 overflow-y-auto">
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="cash-paid-input" className="text-xs font-bold text-[#435B4D]">
                  Uang Diterima
                </label>
                <span className="text-[11px] font-medium text-[#6F866C]">
                  Ketik manual atau pilih nominal cepat
                </span>
              </div>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-[#526B65]">
                  Rp
                </span>
                <input
                  id="cash-paid-input"
                  type="text"
                  inputMode="numeric"
                  value={cashInput}
                  onChange={(e) => setCashInput(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  className="w-full min-h-[48px] pl-11 pr-20 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-xl font-extrabold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                />
                {cashInput && (
                  <button
                    type="button"
                    onClick={() => setCashInput('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#526B65] hover:bg-[#F6F5F0] cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#6F866C]">
                Rekomendasi Nominal Cepat
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectQuickCash(amountDue)}
                  className={`min-h-[48px] px-2.5 py-1.5 rounded-xl border text-center transition-colors cursor-pointer flex flex-col items-center justify-center ${
                    parsedCash === amountDue && cashInput !== ''
                      ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8] shadow-sm'
                      : 'bg-[#EAF3E7] border-[#84AF78] hover:bg-[#DCECD7] text-[#1C342C]'
                  }`}
                >
                  <span className="text-xs font-extrabold leading-tight">Uang Pas</span>
                  <span
                    className={`text-[11px] font-semibold tabular-nums leading-tight mt-0.5 ${
                      parsedCash === amountDue && cashInput !== ''
                        ? 'text-[#A9CD9E]'
                        : 'text-[#435B4D]'
                    }`}
                  >
                    {formatRupiah(amountDue)}
                  </span>
                </button>

                {smartCashSuggestions.map((suggestedAmount) => {
                  const isSelected = parsedCash === suggestedAmount && cashInput !== '';
                  return (
                    <button
                      key={suggestedAmount}
                      type="button"
                      onClick={() => handleSelectQuickCash(suggestedAmount)}
                      className={`min-h-[48px] px-2.5 py-1.5 rounded-xl border text-sm font-bold tabular-nums transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8] shadow-sm'
                          : 'border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#84AF78] text-[#1C342C]'
                      }`}
                    >
                      {formatRupiah(suggestedAmount)}
                    </button>
                  );
                })}
              </div>
            </div>

            {parsedCash >= amountDue ? (
              <div className="rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] px-4 py-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#435B4D]">Kembalian</span>
                <span className="text-lg font-extrabold text-[#1C342C] tabular-nums">
                  {formatRupiah(cashChange)}
                </span>
              </div>
            ) : (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center justify-between text-amber-900">
                <span className="text-xs font-semibold">Uang tunai masih kurang sebesar</span>
                <span className="text-sm font-extrabold tabular-nums">
                  {formatRupiah(cashShortage)}
                </span>
              </div>
            )}
          </div>

          {/* Mandatory Cashier PIN Verification */}
          <div className="pt-4 border-t border-[#E8ECE5] space-y-2">
            <label
              htmlFor="cashier-pin-input"
              className="text-xs font-bold text-[#1C342C] inline-flex items-center gap-1.5"
            >
              <KeyRound className="w-4 h-4 text-[#506F57]" />
              <span>Verifikasi PIN Kasir / Admin (4–6 Digit)</span>
            </label>

            <input
              id="cashier-pin-input"
              name="cashier-pin-code"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              data-lpignore="true"
              maxLength={6}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, ''));
                setPinError('');
              }}
              placeholder="Masukkan PIN kasir"
              style={{ WebkitTextSecurity: 'disc' } as CSSProperties}
              className="w-full min-h-[46px] px-4 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-base font-bold tracking-[0.25em] text-[#1C342C] placeholder:tracking-normal placeholder:font-normal placeholder:text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
            />

            {pinError ? <p className="text-xs font-semibold text-red-700">{pinError}</p> : null}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 pt-3 pb-5 bg-[#FCFBF8] border-t border-[#ECEFE9] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="h-11 px-5 rounded-full border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#ECEEE9] text-[#435B4D] font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!canFinish}
            onClick={handleSubmit}
            className={`h-11 px-6 rounded-full font-bold text-xs sm:text-sm tracking-wide transition-colors ${
              canFinish
                ? 'bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] shadow-[0_8px_18px_-6px_rgba(28,52,44,0.35)] cursor-pointer'
                : 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
            }`}
          >
            {submitting ? 'Menyimpan…' : 'SELESAI & CETAK'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
