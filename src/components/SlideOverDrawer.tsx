import { useEffect, useId, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';

export type SlideOverDrawerSize = 'md' | 'lg' | 'xl';

export interface SlideOverDrawerProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  plainIcon?: boolean;
  size?: SlideOverDrawerSize;
  widthClassName?: string;
  closeOnBackdrop?: boolean;
  hideCloseButton?: boolean;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
  zIndexClassName?: string;
}

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

const DESKTOP_SIZE_CLASSES: Record<SlideOverDrawerSize, string> = {
  md: 'lg:w-[420px] xl:w-[460px]',
  lg: 'lg:w-[500px] xl:w-[540px]',
  xl: 'lg:w-[56%] xl:w-[58%]',
};

const MOBILE_MAX_WIDTH_CLASSES: Record<SlideOverDrawerSize, string> = {
  md: 'max-w-xl',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

function useIsDesktopSplitPane(): boolean {
  const [isDesktop, setIsDesktop] = useState(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return true;
    }
    return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
    setIsDesktop(mql.matches);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
    };
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  return isDesktop;
}

export function SlideOverDrawer({
  title,
  subtitle,
  icon,
  plainIcon = false,
  size = 'md',
  widthClassName,
  closeOnBackdrop = true,
  hideCloseButton = false,
  onClose,
  footer,
  children,
  bodyClassName = '',
  zIndexClassName = 'z-50',
}: SlideOverDrawerProps) {
  const titleId = useId();
  const isDesktopSplitPane = useIsDesktopSplitPane();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const panelInner = (
    <>
      {/* Sticky Header */}
      <div className="px-5 py-4 border-b border-[#ECEFE9] bg-[#FCFBF8] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {icon &&
            (plainIcon ? (
              <div className="shrink-0">{icon}</div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#EAF3E7] border border-[#A9CD9E]/70 text-[#506F57] flex items-center justify-center shrink-0">
                {icon}
              </div>
            ))}
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-base sm:text-lg font-bold text-[#1C342C] leading-snug truncate"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#526B65] truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {!hideCloseButton && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="w-9 h-9 rounded-full bg-[#F6F5F0] hover:bg-[#EAF3E7] text-[#435B4D] hover:text-[#1C342C] flex items-center justify-center transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Scrollable Body */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 ${bodyClassName}`}
      >
        {children}
      </div>

      {/* Sticky Footer */}
      {footer && (
        <div className="px-5 py-3.5 bg-[#FCFBF8] border-t border-[#ECEFE9] shrink-0">
          {footer}
        </div>
      )}
    </>
  );

  // Desktop (lg+): Inline Push / Split-Pane sejajar tabel tanpa backdrop gelap (ala Moka POS)
  if (isDesktopSplitPane) {
    return (
      <motion.aside
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 24 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        role="region"
        aria-labelledby={titleId}
        className={`shrink-0 sticky top-0 self-start ${widthClassName ?? DESKTOP_SIZE_CLASSES[size]} max-h-[calc(100dvh-132px)] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_14px_34px_-16px_rgba(28,52,44,0.22)] flex flex-col overflow-hidden`}
      >
        {panelInner}
      </motion.aside>
    );
  }

  // Mobile / Tablet sempit (< lg): Slide-over overlay fallback dari sisi kanan
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      onClick={closeOnBackdrop ? onClose : undefined}
      className={`fixed inset-0 ${zIndexClassName} bg-[#1C342C]/45 flex justify-end`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${MOBILE_MAX_WIDTH_CLASSES[size]} h-dvh bg-[#FCFBF8] border-l border-[#DFE5DC] shadow-[-16px_0_40px_-16px_rgba(28,52,44,0.28)] flex flex-col overflow-hidden`}
      >
        {panelInner}
      </motion.aside>
    </motion.div>
  );
}
