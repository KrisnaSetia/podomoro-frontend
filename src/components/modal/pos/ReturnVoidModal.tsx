import { useState, type CSSProperties } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, RotateCcw } from 'lucide-react';
import { ModalShell } from '@/src/components/ModalShell';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { RETURN_REASONS } from '@/src/data/posData';
import type { BranchId, UserAccount } from '@/src/types/auth';
import type { Transaction } from '@/src/types/pos';
import { formatRupiah, formatWeightKg } from '@/src/utils/posHelpers';

interface ReturnVoidModalProps {
  activeBranchId: BranchId;
  currentUser: UserAccount;
  transaction: Transaction;
  onClose: () => void;
  onConfirmReturnVoid: (payload: {
    transactionId: string;
    selectedItemIds: string[];
    reason: string;
    cashierName: string;
    loggedInCashierName?: string;
    isResellable: boolean;
  }) => void;
}

export function ReturnVoidModal({
  activeBranchId,
  currentUser,
  transaction,
  onClose,
  onConfirmReturnVoid,
}: ReturnVoidModalProps) {
  const { findActiveUserByPin, getBranchInfo } = useSettings();
  const { showToast } = useUiFeedback();
  const activeBranch = getBranchInfo(activeBranchId);

  const [checkedItemIds, setCheckedItemIds] = useState<string[]>(() =>
    transaction.items.filter((item) => !item.returnedQty).map((item) => item.id)
  );
  const [selectedReason, setSelectedReason] = useState<string>(RETURN_REASONS[0]);
  const [isResellable, setIsResellable] = useState<boolean>(true);
  const [returnPin, setReturnPin] = useState('');

  const handleSelectReason = (reason: string) => {
    setSelectedReason(reason);
    if (reason.toLowerCase().includes('rusak') || reason.toLowerCase().includes('bocor')) {
      setIsResellable(false);
    } else {
      setIsResellable(true);
    }
  };

  const toggleItemCheck = (itemId: string) => {
    setCheckedItemIds((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId]
    );
  };

  const matchedPin = findActiveUserByPin(returnPin, activeBranchId, currentUser);

  const handleConfirmReturn = () => {
    if (checkedItemIds.length === 0) {
      showToast('error', 'Pilih minimal 1 item untuk diproses retur atau void.');
      return;
    }
    if (!matchedPin) {
      showToast('error', 'PIN tidak valid atau akun nonaktif. Periksa kembali PIN Anda.');
      return;
    }
    onConfirmReturnVoid({
      transactionId: transaction.id,
      selectedItemIds: checkedItemIds,
      reason: selectedReason,
      cashierName: matchedPin.fullName,
      loggedInCashierName: currentUser.fullName,
      isResellable,
    });
    onClose();
  };

  return (
    <ModalShell
      title="Retur Barang / Void Nota"
      subtitle={`${transaction.receiptNumber} · Cabang ${activeBranch.city}`}
      icon={<RotateCcw className="w-5 h-5" aria-hidden="true" />}
      size="lg"
      onClose={onClose}
      bodyClassName="space-y-5"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-5 rounded-full border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#ECEEE9] text-[#435B4D] font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirmReturn}
            className={`h-11 px-6 rounded-full font-bold text-xs sm:text-sm transition-colors cursor-pointer ${
              checkedItemIds.length > 0 && matchedPin
                ? 'bg-red-700 hover:bg-red-800 text-[#FCFBF8]'
                : 'bg-[#DCE2DE] text-[#6F866C] hover:bg-[#CFD7D2]'
            }`}
          >
            Proses Retur / Void
          </button>
        </div>
      }
    >
      <div>
        <p className="text-xs font-bold text-[#435B4D] mb-2">
          Centang Item yang Diretur (centang semua untuk Void)
        </p>
        <div className="space-y-2">
          {transaction.items
            .filter((item) => !item.returnedQty)
            .map((item) => {
              const isChecked = checkedItemIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-2xl border cursor-pointer transition-colors ${
                    isChecked
                      ? 'bg-red-50/70 border-red-300'
                      : 'bg-[#F6F5F0]/80 border-[#ECEFE9]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleItemCheck(item.id)}
                      className="w-5 h-5 accent-[#1C342C] rounded cursor-pointer"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-[#1C342C] truncate">
                        {item.name}
                      </span>
                      <span className="block text-xs text-[#526B65] tabular-nums">
                        {item.isBulk
                          ? formatWeightKg(item.qty)
                          : `${item.qty} ${item.unitLabel}`}
                      </span>
                    </span>
                  </span>
                  <span className="text-sm font-bold text-[#1C342C] tabular-nums shrink-0">
                    {formatRupiah(Math.round(item.qty * item.unitPrice))}
                  </span>
                </label>
              );
            })}
        </div>
      </div>

      <div>
        <p className="text-xs font-bold text-[#435B4D] mb-2">
          Alasan Retur / Void
        </p>
        <div className="space-y-2">
          {RETURN_REASONS.map((reason) => (
            <label
              key={reason}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl border cursor-pointer transition-colors ${
                selectedReason === reason
                  ? 'bg-[#EAF3E7] border-[#506F57]'
                  : 'bg-[#F6F5F0]/80 border-[#ECEFE9]'
              }`}
            >
              <input
                type="radio"
                name="return-reason"
                value={reason}
                checked={selectedReason === reason}
                onChange={() => handleSelectReason(reason)}
                className="w-4 h-4 accent-[#1C342C] cursor-pointer"
              />
              <span className="text-sm font-medium text-[#1C342C]">
                {reason}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-bold text-[#435B4D] mb-2">
          Kondisi Barang Retur (Penanganan Stok Cabang)
        </p>
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setIsResellable(true)}
            className={`min-h-[54px] px-3.5 py-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
              isResellable
                ? 'bg-[#EAF3E7] border-[#506F57] text-[#1C342C]'
                : 'bg-[#F6F5F0]/80 border-[#ECEFE9] text-[#526B65]'
            }`}
          >
            <span className="block text-xs font-bold">
              Layak Jual Kembali
            </span>
            <span className="block text-[11px] opacity-80 mt-0.5">
              Stok otomatis kembali ke {activeBranch.city}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setIsResellable(false)}
            className={`min-h-[54px] px-3.5 py-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
              !isResellable
                ? 'bg-amber-50 border-amber-400 text-amber-950'
                : 'bg-[#F6F5F0]/80 border-[#ECEFE9] text-[#526B65]'
            }`}
          >
            <span className="block text-xs font-bold">
              Rusak / Tidak Layak
            </span>
            <span className="block text-[11px] opacity-80 mt-0.5">
              Stok gudang tidak dikembalikan
            </span>
          </button>
        </div>
      </div>

      <div className="pt-3 border-t border-[#ECEFE9] space-y-2">
        <label
          htmlFor="return-pin-input"
          className="text-xs font-bold text-[#1C342C] inline-flex items-center gap-1.5"
        >
          <KeyRound className="w-4 h-4 text-[#506F57]" />
          <span>Konfirmasi PIN Kasir / Admin</span>
        </label>
        <input
          id="return-pin-input"
          name="return-pin-code"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          data-lpignore="true"
          maxLength={6}
          value={returnPin}
          onChange={(e) => setReturnPin(e.target.value.replace(/\D/g, ''))}
          placeholder="Masukkan PIN 4-6 digit"
          style={{ WebkitTextSecurity: 'disc' } as CSSProperties}
          className="w-full h-11 px-4 rounded-full border border-[#D4DDD1] bg-[#FCFBF8] text-base font-bold tracking-[0.25em] text-[#1C342C] placeholder:tracking-normal placeholder:font-normal placeholder:text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
        />
        {matchedPin ? (
          <p className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Terverifikasi: {matchedPin.fullName}</span>
          </p>
        ) : returnPin.length >= 4 ? (
          <p className="text-xs font-semibold text-red-700 inline-flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" />
            <span>PIN tidak valid.</span>
          </p>
        ) : null}
      </div>
    </ModalShell>
  );
}
