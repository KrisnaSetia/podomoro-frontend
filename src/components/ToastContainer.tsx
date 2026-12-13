import { XCircle } from 'lucide-react';
import { ToastNotificationItem } from '@/src/components/ToastNotificationItem';
import { ConfirmDialogModal } from '@/src/components/modal/ConfirmDialogModal';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';

export function ToastContainer() {
  const { toasts, dismissToast, confirmDialog, closeConfirmDialog } =
    useUiFeedback();

  const bannerToasts = toasts.filter((t) => t.type !== 'error');
  const errorToasts = toasts.filter((t) => t.type === 'error');
  const activeErrorModal =
    errorToasts.length > 0 ? errorToasts[errorToasts.length - 1] : null;

  return (
    <>
      {/* 1. Top-Right Stacked Toast Notifications (Success / Info / Warning) */}
      {bannerToasts.length > 0 && (
        <div
          className="fixed top-4 right-4 z-[98] flex flex-col gap-2.5 w-[min(400px,calc(100vw-2rem))] pointer-events-none no-print"
          aria-live="polite"
        >
          {bannerToasts.map((toast) => (
            <div key={toast.id} className="pointer-events-auto">
              <ToastNotificationItem
                id={toast.id}
                type={toast.type}
                title={toast.title}
                message={toast.message}
                durationMs={toast.durationMs ?? 3000}
                onDismiss={dismissToast}
              />
            </div>
          ))}
        </div>
      )}

      {/* 2. Center-Screen Error Modal (Requires OK / Tutup click) */}
      {activeErrorModal && !confirmDialog && (
        <div
          className="fixed inset-0 z-[95] bg-[#1C342C]/50 flex items-center justify-center p-4 no-print"
          role="alertdialog"
          aria-modal="true"
          onClick={() => dismissToast(activeErrorModal.id)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_56px_-12px_rgba(28,52,44,0.38)] p-6 text-center space-y-4"
          >
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-2xl bg-red-50 border-2 border-red-200 text-red-700 flex items-center justify-center shadow-sm">
                <XCircle className="w-9 h-9" aria-hidden="true" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-extrabold text-[#1C342C] tracking-tight">
                {activeErrorModal.title ?? 'Gagal / Ditolak'}
              </h2>
              <p className="text-sm text-[#435B4D] leading-relaxed">
                {activeErrorModal.message}
              </p>
            </div>

            <button
              type="button"
              onClick={() => dismissToast(activeErrorModal.id)}
              className="w-full min-h-[46px] px-5 rounded-xl font-bold text-sm transition-colors cursor-pointer bg-red-700 hover:bg-red-800 text-[#FCFBF8]"
            >
              OK / Tutup
            </button>
          </div>
        </div>
      )}

      {/* 3. Center-Screen Confirmation Dialog before Critical Actions */}
      {confirmDialog && (
        <ConfirmDialogModal
          confirmDialog={confirmDialog}
          onClose={closeConfirmDialog}
        />
      )}
    </>
  );
}
