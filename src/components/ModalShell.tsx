import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';

export type ModalShellSize = 'sm' | 'md' | 'lg' | 'xl';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  plainIcon?: boolean;
  size?: ModalShellSize;
  maxWidthClassName?: string;
  role?: 'dialog' | 'alertdialog';
  closeOnBackdrop?: boolean;
  hideCloseButton?: boolean;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
  zIndexClassName?: string;
}

const SIZE_CLASSES: Record<ModalShellSize, string> = {
  sm: 'max-w-[430px]',
  md: 'max-w-[490px]',
  lg: 'max-w-[560px]',
  xl: 'max-w-[680px]',
};

export function ModalShell({
  title,
  subtitle,
  icon,
  plainIcon = false,
  size = 'md',
  maxWidthClassName,
  role = 'dialog',
  closeOnBackdrop = true,
  hideCloseButton = false,
  onClose,
  footer,
  children,
  bodyClassName = '',
  zIndexClassName = 'z-50',
}: ModalShellProps) {
  const titleId = useId();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14, ease: 'easeOut' }}
      onClick={closeOnBackdrop ? onClose : undefined}
      className={`fixed inset-0 ${zIndexClassName} bg-[#1C342C]/45 flex items-center justify-center p-3 sm:p-4`}
      role={role}
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <motion.div
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidthClassName ?? SIZE_CLASSES[size]} max-h-[90dvh] bg-[#FCFBF8] rounded-3xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.28)] flex flex-col overflow-hidden`}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 pt-5 pb-3.5 border-b border-[#ECEFE9] flex items-center justify-between gap-3 shrink-0">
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
              aria-label="Tutup"
              className="w-9 h-9 rounded-full bg-[#F6F5F0] hover:bg-[#EAF3E7] text-[#435B4D] hover:text-[#1C342C] flex items-center justify-center transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div
          className={`flex-1 overflow-y-auto px-5 sm:px-6 py-4 ${bodyClassName}`}
        >
          {children}
        </div>

        {/* Optional Footer */}
        {footer && (
          <div className="px-5 sm:px-6 pt-3 pb-5 bg-[#FCFBF8] border-t border-[#ECEFE9] shrink-0">
            {footer}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
