import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute top-14 left-3 right-3 z-50 flex flex-col gap-2"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isSuccess = toast.type === 'success';
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl px-3.5 py-3 shadow-lg backdrop-blur-md transition-all border text-[13px] leading-snug font-medium ${
              isError
                ? 'bg-rose-950/95 text-white border-rose-800/80'
                : isSuccess
                ? 'bg-zinc-900/95 text-white border-zinc-800'
                : 'bg-[#6D5DFB]/95 text-white border-[#6D5DFB]'
            }`}
          >
            <span className="mt-0.5 shrink-0">
              {isError ? (
                <AlertCircle className="w-4 h-4 text-rose-400" />
              ) : isSuccess ? (
                <CheckCircle2 className="w-4 h-4 text-[#20C997]" />
              ) : (
                <Info className="w-4 h-4 text-white/90" />
              )}
            </span>
            <p className="flex-1 break-keep">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="알림 닫기"
              className="shrink-0 p-0.5 rounded-lg text-white/70 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
