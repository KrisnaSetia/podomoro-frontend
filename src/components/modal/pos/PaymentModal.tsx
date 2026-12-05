import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  QrCode,
  UserCheck,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useStore } from '@/src/context/StoreContext';
import type { BranchId, UserAccount } from '@/src/types/auth';
import type { Customer, PaymentMethod } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

interface PaymentModalProps {
  activeBranchId: BranchId;
  currentUser: UserAccount;
  isOnline: boolean;
  amountDue: number;
  isRevision: boolean;
  revisionLabel?: string;
  selectedCustomer: Customer | null;
  onOpenCustomerPicker: () => void;
  onClose: () => void;
  onCompletePayment: (payload: {
    paymentMethod: PaymentMethod;
    amountPaid: number;
    changeAmount: number;
    remainingDebt: number;
    referenceNumber?: string;
    pinOwnerName: string;
    offlineTempoOverLimit?: boolean;
  }) => void;
}

const RUPIAH_DENOMINATIONS = [
  500, 1000, 2000, 5000, 10000, 20000, 50000, 100000,
];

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

  // 1. Pembulatan ribuan terdekat ke atas jika ada pecahan < Rp 1.000 (misal 36.500 -> 37.000)
  if (total % 1000 !== 0) {
    candidates.add(Math.ceil(total / 1000) * 1000);
  }

  // 2. Kelipatan Rp 5.000 & Rp 10.000 terdekat di atas total (misal 36.500 -> 40.000; 72.000 -> 75.000 & 80.000)
  const next5k = Math.ceil((total + 1) / 5000) * 5000;
  candidates.add(next5k);

  const next10k = Math.ceil((total + 1) / 10000) * 10000;
  candidates.add(next10k);

  // 3. Pecahan lembar besar Rp 50.000 & Rp 100.000 terdekat di atas total
  const next50k = Math.ceil((total + 1) / 50000) * 50000;
  candidates.add(next50k);

  const next100k = Math.ceil((total + 1) / 100000) * 100000;
  candidates.add(next100k);

  // 4. Lengkapi hingga minimal 4 saran nominal bulat yang natural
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
  activeBranchId,
  currentUser,
  isOnline,
  amountDue,
  isRevision,
  revisionLabel,
  selectedCustomer,
  onOpenCustomerPicker,
  onClose,
  onCompletePayment,
}: PaymentModalProps) {
  const {
    findActiveUserByPin,
    getCustomerActiveDebt,
    getCustomerRemainingCreditLimit,
    showToast,
  } = useStore();

  const [method, setMethod] = useState<PaymentMethod>('tunai');
  const [cashInput, setCashInput] = useState<string>('');
  const [refNumber, setRefNumber] = useState<string>('');
  const [dpInput, setDpInput] = useState<string>('0');
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');

  const parsedCash = Number(cashInput.replace(/\D/g, '')) || 0;
  const parsedDp = Math.min(amountDue, Number(dpInput.replace(/\D/g, '')) || 0);

  const matchedPinUser = findActiveUserByPin(pinInput, activeBranchId, currentUser);
  const isPinValid = Boolean(matchedPinUser);

  const cashShortage = Math.max(0, amountDue - parsedCash);
  const cashChange = Math.max(0, parsedCash - amountDue);
  const remainingDebt = Math.max(0, amountDue - parsedDp);

  // FR-POS-09: Credit Limit Validation for Tempo / DP
  const activeCustomerDebt = selectedCustomer
    ? getCustomerActiveDebt(selectedCustomer.id)
    : 0;
  const remainingCreditLimit = selectedCustomer
    ? getCustomerRemainingCreditLimit(selectedCustomer)
    : 0;
  const tempoExceedsLimit =
    Boolean(selectedCustomer) && remainingDebt > remainingCreditLimit;
  const tempoBlockedOnline = isOnline && tempoExceedsLimit;

  const isPaymentValid =
    method === 'tunai'
      ? parsedCash >= amountDue
      : method === 'transfer_qris'
      ? refNumber.trim().length >= 3
      : Boolean(selectedCustomer) && !tempoBlockedOnline;

  const canFinish = isPaymentValid && isPinValid;

  const smartCashSuggestions = getSmartCashSuggestions(amountDue);

  const handleSelectQuickCash = (amount: number) => {
    setCashInput(String(amount));
  };

  const handleSwitchShortageToDp = () => {
    if (!selectedCustomer) return;
    setMethod('tempo_dp');
    setDpInput(String(Math.min(amountDue, parsedCash)));
  };

  const handleSubmit = () => {
    if (!matchedPinUser) {
      const msg = 'PIN kasir tidak valid atau akun nonaktif. Periksa kembali PIN Anda.';
      setPinError(msg);
      showToast('error', msg);
      return;
    }
    if (!isPaymentValid) {
      showToast('error', 'Nominal pembayaran atau syarat metode pembayaran belum valid.');
      return;
    }

    if (method === 'tunai') {
      onCompletePayment({
        paymentMethod: 'tunai',
        amountPaid: parsedCash,
        changeAmount: cashChange,
        remainingDebt: 0,
        pinOwnerName: matchedPinUser.fullName,
      });
      return;
    }

    if (method === 'transfer_qris') {
      onCompletePayment({
        paymentMethod: 'transfer_qris',
        amountPaid: amountDue,
        changeAmount: 0,
        remainingDebt: 0,
        referenceNumber: refNumber.trim(),
        pinOwnerName: matchedPinUser.fullName,
      });
      return;
    }

    onCompletePayment({
      paymentMethod: 'tempo_dp',
      amountPaid: parsedDp,
      changeAmount: 0,
      remainingDebt,
      pinOwnerName: matchedPinUser.fullName,
      offlineTempoOverLimit: !isOnline && tempoExceedsLimit,
    });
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
              {isRevision
                ? `Pembayaran Selisih (${revisionLabel})`
                : 'Total Tagihan Pembayaran'}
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
            onClick={onClose}
            aria-label="Tutup pembayaran"
            className="w-9 h-9 rounded-full bg-[#FCFBF8]/10 hover:bg-[#FCFBF8]/20 text-[#FCFBF8] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Method Tabs */}
        <div className="px-5 sm:px-6 pt-4 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F6F5F0] border border-[#DFE5DC]">
            <button
              type="button"
              onClick={() => setMethod('tunai')}
              className={`h-10 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                method === 'tunai'
                  ? 'bg-[#1C342C] text-[#FCFBF8]'
                  : 'text-[#435B4D] hover:bg-[#EAF3E7]/70'
              }`}
            >
              <Banknote className="w-4 h-4 shrink-0" />
              <span>Tunai</span>
            </button>
            <button
              type="button"
              onClick={() => setMethod('transfer_qris')}
              className={`h-10 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                method === 'transfer_qris'
                  ? 'bg-[#1C342C] text-[#FCFBF8]'
                  : 'text-[#435B4D] hover:bg-[#EAF3E7]/70'
              }`}
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span className="truncate">Transfer / QRIS</span>
            </button>
            <button
              type="button"
              onClick={() => setMethod('tempo_dp')}
              className={`h-10 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                method === 'tempo_dp'
                  ? 'bg-[#1C342C] text-[#FCFBF8]'
                  : 'text-[#435B4D] hover:bg-[#EAF3E7]/70'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>Tempo / DP</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 flex-1 overflow-y-auto">
          {method === 'tunai' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="cash-paid-input"
                    className="text-xs font-bold text-[#435B4D]"
                  >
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
                    onChange={(e) =>
                      setCashInput(e.target.value.replace(/[^\d]/g, ''))
                    }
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
                    <span className="text-xs font-extrabold leading-tight">
                      Uang Pas
                    </span>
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
                    const isSelected =
                      parsedCash === suggestedAmount && cashInput !== '';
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
                  <span className="text-sm font-semibold text-[#435B4D]">
                    Kembalian
                  </span>
                  <span className="text-lg font-extrabold text-[#1C342C] tabular-nums">
                    {formatRupiah(cashChange)}
                  </span>
                </div>
              ) : (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between text-amber-900">
                    <span className="text-xs font-semibold">
                      Uang masih kurang sebesar
                    </span>
                    <span className="text-sm font-extrabold tabular-nums">
                      {formatRupiah(cashShortage)}
                    </span>
                  </div>
                  {/* FR-POS-09: Lock switch to Tempo / DP if customer is still Pelanggan Umum */}
                  <button
                    type="button"
                    disabled={!selectedCustomer}
                    onClick={handleSwitchShortageToDp}
                    className={`w-full min-h-[42px] px-3 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      selectedCustomer
                        ? 'bg-[#FCFBF8] border-amber-300 hover:bg-amber-100/70 text-amber-900 cursor-pointer'
                        : 'bg-[#ECEEE9] border-[#D6DDD7] text-[#6F866C] cursor-not-allowed'
                    }`}
                  >
                    {!selectedCustomer && <Lock className="w-3.5 h-3.5 shrink-0" />}
                    <span>
                      {selectedCustomer
                        ? `Alihkan Sisa ${formatRupiah(cashShortage)} ke Tempo / DP Piutang`
                        : 'Terkunci · Pilih Pelanggan Terdaftar untuk Tempo / DP'}
                    </span>
                  </button>
                  {!selectedCustomer && (
                    <button
                      type="button"
                      onClick={onOpenCustomerPicker}
                      className="w-full min-h-[38px] rounded-lg bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold cursor-pointer"
                    >
                      Pilih Pelanggan Sekarang
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {method === 'transfer_qris' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#EAF3E7]/70 border border-[#A9CD9E] px-4 py-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#435B4D]">
                  Nominal Transfer / QRIS
                </span>
                <span className="text-base font-extrabold text-[#1C342C] tabular-nums">
                  {formatRupiah(amountDue)}
                </span>
              </div>

              <div>
                <label
                  htmlFor="payment-ref-input"
                  className="block text-xs font-bold text-[#435B4D] mb-1.5"
                >
                  Nomor Referensi / Bukti Transfer (Wajib)
                </label>
                <input
                  id="payment-ref-input"
                  type="text"
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value)}
                  placeholder="Contoh: QRIS-9928172 atau BCA-001293"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                />
              </div>
            </div>
          )}

          {method === 'tempo_dp' && (
            <div className="space-y-4">
              {selectedCustomer ? (
                <div className="rounded-xl bg-[#EAF3E7] border border-[#84AF78] px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserCheck className="w-5 h-5 text-[#506F57] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1C342C] truncate">
                          {selectedCustomer.name}
                        </p>
                        <p className="text-xs text-[#526B65]">
                          {selectedCustomer.phone} · {selectedCustomer.type}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenCustomerPicker}
                      className="px-3 py-1.5 rounded-lg bg-[#FCFBF8] border border-[#DFE5DC] text-xs font-semibold text-[#1C342C] cursor-pointer shrink-0"
                    >
                      Ganti
                    </button>
                  </div>

                  {/* Credit Limit Summary */}
                  <div className="pt-2 border-t border-[#A9CD9E]/70 grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                    <div>
                      <span className="block text-[#526B65]">Limit Piutang</span>
                      <span className="font-bold text-[#1C342C]">
                        {formatRupiah(selectedCustomer.creditLimit)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#526B65]">Piutang Aktif</span>
                      <span className="font-bold text-amber-900">
                        {formatRupiah(activeCustomerDebt)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#526B65]">Sisa Limit</span>
                      <span
                        className={`font-extrabold ${
                          remainingCreditLimit < remainingDebt
                            ? 'text-red-700'
                            : 'text-[#506F57]'
                        }`}
                      >
                        {formatRupiah(remainingCreditLimit)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 space-y-2.5">
                  <div className="flex items-start gap-2 text-red-700 text-xs font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Pembayaran Tempo / DP wajib memilih pelanggan terdaftar terlebih dahulu (tidak tersedia untuk Pelanggan Umum).
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCustomerPicker}
                    className="w-full min-h-[44px] rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold cursor-pointer"
                  >
                    Pilih Pelanggan Terdaftar
                  </button>
                </div>
              )}

              <div>
                <label
                  htmlFor="dp-amount-input"
                  className="block text-xs font-bold text-[#435B4D] mb-1.5"
                >
                  Uang Muka / DP Dibayar Sekarang (isi 0 jika tempo penuh)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#526B65]">
                    Rp
                  </span>
                  <input
                    id="dp-amount-input"
                    type="text"
                    inputMode="numeric"
                    value={dpInput}
                    onChange={(e) =>
                      setDpInput(e.target.value.replace(/[^\d]/g, ''))
                    }
                    className="w-full min-h-[46px] pl-11 pr-4 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-base font-bold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] px-4 py-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#526B65]">
                  Sisa Piutang / Tempo Baru
                </span>
                <span className="text-base font-extrabold text-[#1C342C] tabular-nums">
                  {formatRupiah(remainingDebt)}
                </span>
              </div>

              {selectedCustomer &&
                tempoExceedsLimit &&
                (isOnline ? (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-xs font-semibold text-red-700 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Tempo ditolak: Sisa piutang baru ({formatRupiah(remainingDebt)}) melebihi sisa limit piutang pelanggan ({formatRupiah(remainingCreditLimit)}). Tambah DP atau pilih metode tunai/transfer.
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-3 text-xs font-semibold text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>
                      Mode Offline: Sisa piutang ({formatRupiah(remainingDebt)}) melebihi sisa limit pelanggan ({formatRupiah(remainingCreditLimit)}). Transaksi tetap diizinkan dan akan masuk Daftar Tinjauan Admin.
                    </span>
                  </div>
                ))}
            </div>
          )}

          {/* Mandatory Cashier PIN Verification (Live from StoreContext users) */}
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
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, ''));
                setPinError('');
              }}
              placeholder="Masukkan PIN kasir"
              className="w-full min-h-[46px] px-4 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-base font-bold tracking-[0.25em] text-[#1C342C] placeholder:tracking-normal placeholder:font-normal placeholder:text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
            />

            {matchedPinUser ? (
              <p className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Terverifikasi: {matchedPinUser.fullName} (
                  {matchedPinUser.role === 'admin' ? 'Admin' : 'Kasir'})
                </span>
              </p>
            ) : pinInput.length >= 4 ? (
              <p className="text-xs font-semibold text-red-700 inline-flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                <span>PIN kasir tidak valid atau akun sedang nonaktif.</span>
              </p>
            ) : pinError ? (
              <p className="text-xs font-semibold text-red-700">{pinError}</p>
            ) : null}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 pt-3 pb-5 bg-[#FCFBF8] border-t border-[#ECEFE9] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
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
            SELESAI &amp; CETAK
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
