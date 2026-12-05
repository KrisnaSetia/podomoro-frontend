import { AlertTriangle, HelpCircle } from 'lucide-react';
import { motion } from 'motion/react';
import type { ConfirmDialogConfig } from '@/src/types/pos';

interface ConfirmDialogModalProps {
  confirmDialog: ConfirmDialogConfig;
  onClose: () => void;
}

export function ConfirmDialogModal({
  confirmDialog,
  onClose,
}: ConfirmDialogModalProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14, ease: 'easeOut' }}
      className="fixed inset-0 z-[100] bg-[#1C342C]/45 flex items-center justify-center p-3 sm:p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className="w-full max-w-[430px] bg-[#FCFBF8] rounded-3xl border border-[#DFE5DC] shadow-[0_24px_56px_-12px_rgba(28,52,44,0.35)] p-5 sm:p-6 text-center space-y-5"
      >
        <div className="flex justify-center">
          {confirmDialog.tone === 'danger' ? (
            <div className="w-14 h-14 rounded-full bg-red-50 border border-red-200 text-red-700 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" aria-hidden="true" />
            </div>
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center">
              <HelpCircle className="w-7 h-7" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <h2
            id="confirm-dialog-title"
            className="text-lg font-extrabold text-[#1C342C] tracking-tight"
          >
            {confirmDialog.title}
          </h2>
          <p className="text-sm text-[#435B4D] leading-relaxed">
            {confirmDialog.message}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-full border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#ECEEE9] text-[#435B4D] font-bold text-sm transition-colors cursor-pointer"
          >
            {confirmDialog.cancelLabel ?? 'Batal'}
          </button>
          <button
            type="button"
            onClick={() => {
              const fn = confirmDialog.onConfirm;
              onClose();
              fn();
            }}
            className={`h-11 px-4 rounded-full font-bold text-sm transition-colors cursor-pointer ${
              confirmDialog.tone === 'danger'
                ? 'bg-red-700 hover:bg-red-800 text-[#FCFBF8]'
                : 'bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8]'
            }`}
          >
            {confirmDialog.confirmLabel ?? 'Ya, Lanjutkan'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
