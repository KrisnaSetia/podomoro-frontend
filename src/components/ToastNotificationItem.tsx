import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { ToastType } from '@/src/types/pos';

export interface ToastNotificationItemProps {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  durationMs?: number;
  onDismiss?: (id: string) => void;
}

interface ToastVariantStyle {
  containerClass: string;
  progressClass: string;
  defaultTitle: string;
  Icon: LucideIcon;
}

const VARIANT_CONFIG: Record<ToastType, ToastVariantStyle> = {
  success: {
    containerClass: 'bg-[#BCF5C8] text-[#18181B]',
    progressClass: 'bg-[#1B5E20]/35',
    defaultTitle: 'Berhasil',
    Icon: CheckCircle2,
  },
  info: {
    containerClass: 'bg-[#BBE6FB] text-[#18181B]',
    progressClass: 'bg-[#0C4A6E]/35',
    defaultTitle: 'Informasi',
    Icon: Info,
  },
  warning: {
    containerClass: 'bg-[#F9E3C1] text-[#18181B]',
    progressClass: 'bg-[#92400E]/35',
    defaultTitle: 'Peringatan',
    Icon: AlertCircle,
  },
  error: {
    containerClass: 'bg-[#FDBDC0] text-[#18181B]',
    progressClass: 'bg-[#991B1B]/35',
    defaultTitle: 'Gagal',
    Icon: XCircle,
  },
};

const EXIT_DURATION_MS = 180;

export function ToastNotificationItem({
  id,
  type,
  title,
  message,
  durationMs = 3000,
  onDismiss,
}: ToastNotificationItemProps) {
  const variant = VARIANT_CONFIG[type];
  const { Icon } = variant;

  const [isVisible, setIsVisible] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const remainingRef = useRef(durationMs);
  const startedAtRef = useRef<number | null>(null);
  const dismissTimerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);

  const handleRequestDismiss = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    setIsVisible(false);
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    exitTimerRef.current = window.setTimeout(() => {
      onDismiss?.(id);
    }, EXIT_DURATION_MS);
  }, [id, isClosing, onDismiss]);

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setIsVisible(true);
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      if (exitTimerRef.current) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (durationMs <= 0 || isClosing) return;

    if (isPaused) {
      if (dismissTimerRef.current) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
      if (startedAtRef.current !== null) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(0, remainingRef.current - elapsed);
        startedAtRef.current = null;
      }
      return;
    }

    if (remainingRef.current <= 0) {
      handleRequestDismiss();
      return;
    }

    startedAtRef.current = Date.now();
    dismissTimerRef.current = window.setTimeout(() => {
      handleRequestDismiss();
    }, remainingRef.current);

    return () => {
      if (dismissTimerRef.current) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };
  }, [durationMs, isPaused, isClosing, handleRequestDismiss]);

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className={`relative overflow-hidden rounded-xl shadow-[0_12px_28px_-10px_rgba(24,24,27,0.22)] will-change-transform transition-[transform,opacity] duration-200 ease-out ${
        variant.containerClass
      } ${
        isVisible
          ? 'translate-x-0 opacity-100'
          : 'translate-x-8 opacity-0 pointer-events-none'
      }`}
    >
      <div className="px-4 py-3.5 flex items-start gap-3">
        <Icon
          className="w-5 h-5 text-[#18181B] shrink-0 mt-0.5"
          strokeWidth={1.85}
          aria-hidden="true"
        />

        <div className="min-w-0 flex-1 pr-1">
          <p className="text-[15px] font-bold text-[#18181B] leading-snug">
            {title ?? variant.defaultTitle}
          </p>
          <p className="text-[13px] font-normal text-[#18181B]/90 leading-snug mt-0.5 break-words">
            {message}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRequestDismiss}
          aria-label="Tutup notifikasi"
          className="w-7 h-7 -mr-1 -mt-0.5 rounded-lg text-[#18181B]/75 hover:text-[#18181B] hover:bg-black/5 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={2} />
        </button>
      </div>

      {durationMs > 0 && (
        <div className="h-[3px] w-full bg-black/5 overflow-hidden">
          <div
            className={`h-full origin-left ${variant.progressClass}`}
            style={{
              animationName: 'toast-shrink',
              animationDuration: `${durationMs}ms`,
              animationTimingFunction: 'linear',
              animationFillMode: 'forwards',
              animationPlayState: isPaused ? 'paused' : 'running',
            }}
          />
        </div>
      )}
    </div>
  );
}
