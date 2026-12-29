import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { ModalShell } from '@/src/components/ModalShell';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { RETURN_REASONS } from '@/src/data/uiConstants';
import type { BranchId } from '@/src/types/auth';
import type { Transaction } from '@/src/types/pos';
import { formatRupiah, formatWeightKg } from '@/src/utils/posHelpers';

interface ReturnVoidModalProps {
  activeBranchId: BranchId;
  transaction: Transaction;
  onClose: () => void;
  onConfirmReturnVoid: (payload: {
    transactionId: string;
    selectedItemIds: string[];
    reason: string;
    isResellable: boolean;
  }) => Promise<void>;
}

export function ReturnVoidModal({
  activeBranchId,
  transaction,
  onClose,
  onConfirmReturnVoid,
}: ReturnVoidModalProps) {
  const { getBranchInfo } = useSettings();
  const { showToast } = useUiFeedback();
  const activeBranch = getBranchInfo(activeBranchId);

  const [checkedItemIds, setCheckedItemIds] = useState<string[]>(() =>
    transaction.items.filter((item) => !item.returnedQty).map((item) => item.id)
  );
  const [selectedReason, setSelectedReason] = useState<string>(RETURN_REASONS[0]);
  const [isResellable, setIsResellable] = useState<boolean>(true);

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
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const [submitting, setSubmitting] = useState(false);
  const canConfirm = checkedItemIds.length > 0 && selectedReason.trim().length > 0;

  const handleConfirmReturn = async () => {
    if (submitting) return;
    if (checkedItemIds.length === 0) {
      showToast('error', 'Pilih minimal 1 item untuk diproses retur atau void.');
      return;
    }
    if (!selectedReason.trim()) {
      showToast('error', 'Pilih alasan retur atau void.');
      return;
    }
    setSubmitting(true);
    try {
      await onConfirmReturnVoid({
        transactionId: transaction.id,
        selectedItemIds: checkedItemIds,
        reason: selectedReason,
        isResellable,
      });
      onClose();
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Retur gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Retur Barang / Void Nota"
      subtitle={`${transaction.receiptNumber} · Cabang ${activeBranch.city}`}
      icon={<RotateCcw className="w-5 h-5" aria-hidden="true" />}
      size="lg"
      onClose={() => {
        if (!submitting) onClose();
      }}
      bodyClassName="space-y-5"
      footer={
        <div className="flex items-center justify-end gap-2.5">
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
            disabled={submitting || !canConfirm}
            onClick={handleConfirmReturn}
            className={`h-11 px-6 rounded-full font-bold text-xs sm:text-sm transition-colors ${
              canConfirm && !submitting
                ? 'bg-red-700 hover:bg-red-800 text-[#FCFBF8] cursor-pointer'
                : 'bg-[#DCE2DE] text-[#6F866C] cursor-not-allowed'
            }`}
          >
            {submitting ? 'Memproses…' : 'Proses Retur'}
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
                    isChecked ? 'bg-red-50/70 border-red-300' : 'bg-[#F6F5F0]/80 border-[#ECEFE9]'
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
                        {item.isBulk ? formatWeightKg(item.qty) : `${item.qty} ${item.unitLabel}`}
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
        <p className="text-xs font-bold text-[#435B4D] mb-2">Alasan Retur</p>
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
              <span className="text-sm font-medium text-[#1C342C]">{reason}</span>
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
            <span className="block text-xs font-bold">Layak Jual Kembali</span>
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
            <span className="block text-xs font-bold">Rusak / Tidak Layak</span>
            <span className="block text-[11px] opacity-80 mt-0.5">
              Stok gudang tidak dikembalikan
            </span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
