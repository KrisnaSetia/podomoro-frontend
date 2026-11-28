import { useState } from 'react';
import { X } from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import type { Transaction } from '@/src/types/pos';
import { formatRupiah } from '@/src/utils/posHelpers';

interface RecordInstallmentModalProps {
  transaction: Transaction;
  onClose: () => void;
}

export function RecordInstallmentModal({
  transaction,
  onClose,
}: RecordInstallmentModalProps) {
  const { recordDebtInstallment, showToast } = useStore();
  const [installmentAmount, setInstallmentAmount] = useState(() =>
    String(transaction.remainingDebt)
  );
  const [installmentMethod, setInstallmentMethod] = useState<
    'Tunai' | 'Transfer / QRIS'
  >('Tunai');
  const [installmentNote, setInstallmentNote] = useState('');

  const handleSaveInstallment = () => {
    const amt = Number(installmentAmount.replace(/\D/g, '')) || 0;
    if (amt <= 0) {
      showToast('error', 'Nominal cicilan wajib diisi lebih dari Rp 0.');
      return;
    }

    recordDebtInstallment({
      transactionId: transaction.id,
      amount: amt,
      method: installmentMethod,
      note: installmentNote.trim() || undefined,
    });

    const paid = Math.min(transaction.remainingDebt, amt);
    const isNowPaidOff = paid >= transaction.remainingDebt;

    showToast(
      'success',
      isNowPaidOff
        ? `Pelunasan ${formatRupiah(paid)} untuk nota ${transaction.receiptNumber} berhasil dicatat (LUNAS).`
        : `Cicilan ${formatRupiah(paid)} untuk nota ${transaction.receiptNumber} berhasil dicatat.`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[440px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.3)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#1C342C]">
              Catat Pembayaran Cicilan
            </h2>
            <p className="text-xs text-[#526B65]">
              {transaction.customer?.name} · {transaction.receiptNumber}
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

        <div className="p-6 space-y-4">
          <div className="rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] px-4 py-3 flex items-center justify-between tabular-nums">
            <span className="text-xs font-semibold text-[#526B65]">
              Sisa Piutang Saat Ini
            </span>
            <span className="text-base font-extrabold text-amber-800">
              {formatRupiah(transaction.remainingDebt)}
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-[#435B4D]">
                Nominal Cicilan (Rp)
              </label>
              <button
                type="button"
                onClick={() =>
                  setInstallmentAmount(String(transaction.remainingDebt))
                }
                className="text-xs font-bold text-[#506F57] hover:underline cursor-pointer"
              >
                Lunasi Semua
              </button>
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={installmentAmount}
              onChange={(e) =>
                setInstallmentAmount(e.target.value.replace(/[^\d]/g, ''))
              }
              className="w-full min-h-[46px] px-4 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-lg font-extrabold text-[#1C342C] tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Metode Pembayaran
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['Tunai', 'Transfer / QRIS'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setInstallmentMethod(m)}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold cursor-pointer ${
                    installmentMethod === m
                      ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                      : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={installmentNote}
              onChange={(e) => setInstallmentNote(e.target.value)}
              placeholder="Contoh: Transfer BCA atas nama Ibu Siti"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
            />
          </div>
        </div>

        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-[#435B4D] font-semibold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSaveInstallment}
            className="min-h-[46px] px-6 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-bold text-sm cursor-pointer"
          >
            Simpan Pembayaran
          </button>
        </div>
      </div>
    </div>
  );
}
