import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToastStore } from '@/store/toastStore';

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[90] flex flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="dl-menu-shadow pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--dl-text)]"
        >
          {t.tone === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
          {t.tone === 'error' && <XCircle className="h-4 w-4 shrink-0 text-red-500" />}
          {t.tone === 'warning' && <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />}
          {t.tone === 'info' && <Info className="h-4 w-4 shrink-0 text-blue-500" />}
          <span className="flex-1 leading-snug">{t.message}</span>
          {t.actionLabel && t.onAction && (
            <button
              type="button"
              onClick={() => {
                t.onAction?.();
                dismiss(t.id);
              }}
              className="rounded px-2 py-0.5 text-[11px] font-semibold text-[var(--dl-accent)] hover:bg-[var(--dl-accent-soft)]"
            >
              {t.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
