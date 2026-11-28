import { useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, X } from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import { getBranchById } from '@/src/data/accounts';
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
  const { findActiveUserByPin, showToast } = useStore();
  const activeBranch = getBranchById(activeBranchId);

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
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="return-modal-title"
    >
      <div className="w-full max-w-[500px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.3)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between">
          <div>
            <h3
              id="return-modal-title"
              className="text-lg font-bold text-[#1C342C]"
            >
              Retur Barang / Void Nota
            </h3>
            <p className="text-xs text-[#526B65] tabular-nums">
              {transaction.receiptNumber} · Cabang {activeBranch.city}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[68vh] overflow-y-auto">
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
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-red-50/70 border-red-300'
                          : 'bg-[#F6F5F0] border-[#DFE5DC]'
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
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                    selectedReason === reason
                      ? 'bg-[#EAF3E7] border-[#506F57]'
                      : 'bg-[#F6F5F0] border-[#DFE5DC]'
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
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsResellable(true)}
                className={`min-h-[54px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                  isResellable
                    ? 'bg-[#EAF3E7] border-[#506F57] text-[#1C342C]'
                    : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#526B65]'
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
                className={`min-h-[54px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                  !isResellable
                    ? 'bg-amber-50 border-amber-400 text-amber-950'
                    : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#526B65]'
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

          <div className="pt-3 border-t border-[#E8ECE5] space-y-2">
            <label
              htmlFor="return-pin-input"
              className="text-xs font-bold text-[#1C342C] inline-flex items-center gap-1.5"
            >
              <KeyRound className="w-4 h-4 text-[#506F57]" />
              <span>Konfirmasi PIN Kasir / Admin</span>
            </label>
            <input
              id="return-pin-input"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={returnPin}
              onChange={(e) => setReturnPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Masukkan PIN 4-6 digit"
              className="w-full min-h-[46px] px-4 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-base font-bold tracking-[0.25em] text-[#1C342C] placeholder:tracking-normal placeholder:font-normal placeholder:text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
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
        </div>

        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-[#435B4D] font-semibold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirmReturn}
            className={`min-h-[46px] px-6 rounded-xl font-bold text-sm transition-colors cursor-pointer ${
              checkedItemIds.length > 0 && matchedPin
                ? 'bg-red-700 hover:bg-red-800 text-white'
                : 'bg-[#DCE2DE] text-[#6F866C] hover:bg-[#CFD7D2]'
            }`}
          >
            Proses Retur / Void
          </button>
        </div>
      </div>
    </div>
  );
}
