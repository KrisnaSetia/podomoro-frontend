import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface DetailSlidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  panelWidth?: number;
  title: ReactNode;
  subtitle?: ReactNode;
  headerLeading?: ReactNode;
  headerBadges?: ReactNode;
  headerActions?: ReactNode;
  footer?: ReactNode;
  ariaLabel?: string;
  children: ReactNode;
}

interface PanelContentSnapshot {
  title: ReactNode;
  subtitle?: ReactNode;
  headerLeading?: ReactNode;
  headerBadges?: ReactNode;
  headerActions?: ReactNode;
  footer?: ReactNode;
  ariaLabel?: string;
  children: ReactNode;
}

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';
const EXIT_DURATION_MS = 220;

function useIsDesktopPush(): boolean {
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
    setIsDesktop(mql.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export function DetailSlidePanel({
  isOpen,
  onClose,
  panelWidth = 460,
  title,
  subtitle,
  headerLeading,
  headerBadges,
  headerActions,
  footer,
  ariaLabel,
  children,
}: DetailSlidePanelProps) {
  const isDesktopPush = useIsDesktopPush();
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);

  const lastSnapshotRef = useRef<PanelContentSnapshot>({
    title,
    subtitle,
    headerLeading,
    headerBadges,
    headerActions,
    footer,
    ariaLabel,
    children,
  });

  if (isOpen) {
    lastSnapshotRef.current = {
      title,
      subtitle,
      headerLeading,
      headerBadges,
      headerActions,
      footer,
      ariaLabel,
      children,
    };
  }

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    if (isOpen) {
      setShouldRender(true);
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
    } else {
      setIsVisible(false);
      timerId = setTimeout(() => {
        setShouldRender(false);
      }, EXIT_DURATION_MS);
    }

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      if (timerId !== undefined) clearTimeout(timerId);
    };
  }, [isOpen]);

  if (!shouldRender) {
    return null;
  }

  const snapshot = isOpen
    ? {
        title,
        subtitle,
        headerLeading,
        headerBadges,
        headerActions,
        footer,
        ariaLabel,
        children,
      }
    : lastSnapshotRef.current;

  const panelInner = (
    <>
      <div className="px-5 py-4 border-b border-[#DFE5DC] bg-[#FCFBF8] flex items-start justify-between gap-3 shrink-0">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {snapshot.headerLeading && (
            <div className="shrink-0 mt-0.5">{snapshot.headerLeading}</div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-[#1C342C] leading-snug break-words">
                {snapshot.title}
              </h2>
              {snapshot.headerBadges}
            </div>
            {snapshot.subtitle && (
              <div className="text-xs text-[#526B65] mt-0.5 leading-relaxed">
                {snapshot.subtitle}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {snapshot.headerActions}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail"
            className="w-9 h-9 rounded-xl border border-[#DFE5DC] text-[#526B65] hover:bg-[#F6F5F0] hover:text-[#1C342C] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5">
        {snapshot.children}
      </div>

      {snapshot.footer && (
        <div className="px-5 py-3.5 bg-[#F6F5F0] border-t border-[#DFE5DC] shrink-0">
          {snapshot.footer}
        </div>
      )}
    </>
  );

  if (isDesktopPush) {
    return (
      <div
        className="shrink-0 overflow-hidden transition-[width,margin] duration-200 ease-out sticky top-0 self-start"
        style={{
          width: isVisible ? `${panelWidth}px` : '0px',
          marginLeft: isVisible ? '20px' : '0px',
        }}
      >
        <aside
          data-detail-slide-panel="true"
          role="region"
          aria-label={snapshot.ariaLabel ?? 'Panel Detail'}
          style={{ width: `${panelWidth}px` }}
          className={`max-h-[calc(100vh-116px)] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_14px_34px_-16px_rgba(28,52,44,0.22)] flex flex-col overflow-hidden [contain:layout_style] will-change-transform transition-[transform,opacity] duration-200 ease-out ${
            isVisible
              ? 'translate-x-0 opacity-100'
              : 'translate-x-6 opacity-0 pointer-events-none'
          }`}
        >
          {panelInner}
        </aside>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-40 flex justify-end ${
        isVisible ? '' : 'pointer-events-none'
      }`}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 bg-[#1C342C]/35 transition-opacity duration-200 ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <aside
        data-detail-slide-panel="true"
        role="dialog"
        aria-modal="true"
        aria-label={snapshot.ariaLabel ?? 'Panel Detail'}
        style={{ maxWidth: `min(92vw, ${panelWidth}px)` }}
        className={`relative z-10 h-full w-full bg-[#FCFBF8] border-l border-[#DFE5DC] shadow-[0_24px_56px_-16px_rgba(28,52,44,0.32)] flex flex-col overflow-hidden [contain:layout_style] will-change-transform transition-transform duration-200 ease-out ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {panelInner}
      </aside>
    </div>
  );
}
