import { CheckCircle2, XCircle } from 'lucide-react';
import { ConfirmDialogModal } from '@/src/components/modal/ConfirmDialogModal';
import { useStore } from '@/src/context/StoreContext';

export function ToastContainer() {
  const { toasts, dismissToast, confirmDialog, closeConfirmDialog } = useStore();
  const activePopup = toasts.length > 0 ? toasts[toasts.length - 1] : null;

  return (
    <>
      {/* 1. Center-Screen Result Pop-up (Success / Error) */}
      {activePopup && !confirmDialog && (
        <div
          className="fixed inset-0 z-[95] bg-[#1C342C]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role={activePopup.type === 'success' ? 'status' : 'alertdialog'}
          aria-modal="true"
          onClick={() => dismissToast(activePopup.id)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_56px_-12px_rgba(28,52,44,0.38)] p-6 text-center space-y-4"
          >
            <div className="flex justify-center">
              {activePopup.type === 'success' ? (
                <div className="w-16 h-16 rounded-2xl bg-[#EAF3E7] border-2 border-[#A9CD9E] text-[#506F57] flex items-center justify-center shadow-sm">
                  <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-red-50 border-2 border-red-200 text-red-700 flex items-center justify-center shadow-sm">
                  <XCircle className="w-9 h-9" aria-hidden="true" />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-extrabold text-[#1C342C] tracking-tight">
                {activePopup.title ??
                  (activePopup.type === 'success'
                    ? 'Berhasil Diproses'
                    : 'Gagal / Ditolak')}
              </h2>
              <p className="text-sm text-[#435B4D] leading-relaxed">
                {activePopup.message}
              </p>
            </div>

            <button
              type="button"
              onClick={() => dismissToast(activePopup.id)}
              className={`w-full min-h-[46px] px-5 rounded-xl font-bold text-sm transition-colors cursor-pointer ${
                activePopup.type === 'success'
                  ? 'bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8]'
                  : 'bg-red-700 hover:bg-red-800 text-white'
              }`}
            >
              OK / Tutup
            </button>
          </div>
        </div>
      )}

      {/* 2. Center-Screen Confirmation Dialog before Critical Actions */}
      {confirmDialog && (
        <ConfirmDialogModal
          confirmDialog={confirmDialog}
          onClose={closeConfirmDialog}
        />
      )}
    </>
  );
}
