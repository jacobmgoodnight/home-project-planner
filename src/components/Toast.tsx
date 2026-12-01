import { createContext, useContext, useEffect } from 'react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'info' | 'error';
  /** Present when the change can be undone. */
  onUndo?: () => void;
}

interface ToastState {
  toast: ToastMessage | null;
  dismiss(): void;
}

/**
 * Open sheets are modal (everything behind them is inert), so a toast has to render
 * inside whichever sheet is open to stay visible and tappable.
 */
export const ToastContext = createContext<ToastState>({ toast: null, dismiss: () => {} });

export function ToastOutlet() {
  const { toast, dismiss } = useContext(ToastContext);
  return <Toast toast={toast} onDismiss={dismiss} />;
}

function Toast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss(): void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, toast.onUndo ? 7000 : 4500);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {toast ? (
        <div key={toast.id} className={`toast${toast.tone === 'error' ? ' is-error' : ''}`}>
          <span>{toast.text}</span>
          {toast.onUndo ? (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                toast.onUndo?.();
                onDismiss();
              }}
            >
              Undo
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
