import { useEffect } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const SW_UPDATE_INTERVAL_MS = 60 * 60 * 1000;

export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      const checkUpdate = () => {
        if (navigator.onLine) {
          void registration.update().catch(() => {});
        }
      };

      const intervalId = window.setInterval(checkUpdate, SW_UPDATE_INTERVAL_MS);
      window.addEventListener('online', checkUpdate);

      return () => {
        window.clearInterval(intervalId);
        window.removeEventListener('online', checkUpdate);
      };
    },
  });

  useEffect(() => {
    if (!needRefresh) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNeedRefresh(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [needRefresh, setNeedRefresh]);

  return (
    <AnimatePresence>
      {needRefresh && (
        <motion.aside
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-[97] w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] p-4 shadow-[0_18px_40px_-12px_rgba(28,52,44,0.28)] no-print"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] text-[#506F57]">
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold text-[#1C342C]">
                  Pembaruan aplikasi tersedia
                </p>
                <button
                  type="button"
                  onClick={() => setNeedRefresh(false)}
                  aria-label="Tutup pemberitahuan pembaruan"
                  className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#6F866C] transition-colors hover:bg-[#EAF3E7] hover:text-[#1C342C] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-[#435B4D]">
                Selesaikan transaksi yang sedang berjalan, lalu muat ulang untuk memakai versi terbaru.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void updateServiceWorker(true)}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full bg-[#1C342C] px-4 text-xs font-bold text-[#FCFBF8] transition-colors hover:bg-[#27463C] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Muat Ulang
                </button>
                <button
                  type="button"
                  onClick={() => setNeedRefresh(false)}
                  className="inline-flex min-h-[36px] items-center justify-center rounded-full border border-[#DFE5DC] bg-[#F6F5F0] px-4 text-xs font-semibold text-[#435B4D] transition-colors hover:bg-[#EAF3E7] hover:text-[#1C342C] cursor-pointer"
                >
                  Nanti
                </button>
              </div>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
