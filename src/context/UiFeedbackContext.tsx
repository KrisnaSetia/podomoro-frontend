import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  ConfirmDialogConfig,
  ToastNotification,
  ToastType,
} from '@/src/types/pos';

export interface UiFeedbackContextValue {
  toasts: ToastNotification[];
  showToast: (
    type: ToastType,
    message: string,
    title?: string,
    durationMs?: number
  ) => void;
  dismissToast: (id: string) => void;
  confirmDialog: ConfirmDialogConfig | null;
  openConfirmDialog: (config: ConfirmDialogConfig) => void;
  closeConfirmDialog: () => void;
}

const UiFeedbackContext = createContext<UiFeedbackContextValue | null>(null);

export function UiFeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [confirmDialog, setConfirmDialog] =
    useState<ConfirmDialogConfig | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      type: ToastType,
      message: string,
      title?: string,
      durationMs?: number
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const nextToast: ToastNotification = {
        id,
        type,
        title,
        message,
        durationMs: type === 'error' ? durationMs : durationMs ?? 3000,
      };

      setToasts((prev) => {
        if (type === 'error') {
          const nonErrorToasts = prev.filter((t) => t.type !== 'error');
          return [...nonErrorToasts, nextToast];
        }
        return [...prev, nextToast];
      });
    },
    []
  );

  const openConfirmDialog = useCallback((config: ConfirmDialogConfig) => {
    setConfirmDialog(config);
  }, []);

  const closeConfirmDialog = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  const value = useMemo<UiFeedbackContextValue>(
    () => ({
      toasts,
      showToast,
      dismissToast,
      confirmDialog,
      openConfirmDialog,
      closeConfirmDialog,
    }),
    [
      toasts,
      showToast,
      dismissToast,
      confirmDialog,
      openConfirmDialog,
      closeConfirmDialog,
    ]
  );

  return (
    <UiFeedbackContext.Provider value={value}>
      {children}
    </UiFeedbackContext.Provider>
  );
}

export function useUiFeedback(): UiFeedbackContextValue {
  const ctx = useContext(UiFeedbackContext);
  if (!ctx) {
    throw new Error('useUiFeedback harus digunakan di dalam UiFeedbackProvider');
  }
  return ctx;
}
