import {AlertCircle, CheckCircle2, Info, X} from 'lucide-react';
import type {ToastItem} from '../types/sales';

interface ToastContainerProps {
  toasts: readonly ToastItem[];
  onDismiss: (id: string) => void;
}

const TOAST_STYLES = {
  success: 'border-emerald-200 bg-white text-emerald-800',
  error: 'border-rose-200 bg-white text-rose-800',
  info: 'border-slate-200 bg-white text-slate-800',
} as const;

export function ToastContainer({toasts, onDismiss}: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print pointer-events-none fixed bottom-5 right-5 left-5 sm:left-auto z-50 flex flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg shadow-slate-900/10 ${TOAST_STYLES[toast.type]}`}
        >
          <div className="flex items-center gap-2.5">
            {toast.type === 'success' && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            )}
            {toast.type === 'error' && (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            )}
            {toast.type === 'info' && (
              <Info className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Tutup notifikasi"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
