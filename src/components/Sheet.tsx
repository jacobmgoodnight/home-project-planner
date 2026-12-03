import { useEffect, useId, useRef } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { CloseIcon } from './Icons.tsx';
import { ToastOutlet } from './Toast.tsx';

interface SheetProps {
  title: ReactNode;
  onClose(): void;
  children: ReactNode;
  footer?: ReactNode;
  /** Visually hide the heading (it stays available to screen readers). */
  hideTitle?: boolean;
  className?: string;
}

/** A modal panel: a bottom sheet on phones, a centered dialog on larger screens. */
export function Sheet({ title, onClose, children, footer, hideTitle, className }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // Browsers can close a modal on their own (e.g. a second Escape press); keep app state in sync.
    // `close` events are queued, so one from an earlier close() can arrive after the dialog was
    // reopened — only react if the dialog is really closed now.
    let mounted = true;
    const onNativeClose = () => {
      if (mounted && !dialog.open) closeRef.current();
    };
    dialog.addEventListener('close', onNativeClose);
    return () => {
      mounted = false;
      dialog.removeEventListener('close', onNativeClose);
      if (dialog.open) dialog.close();
    };
  }, []);

  function onBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return;
    const box = event.currentTarget.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) closeRef.current();
  }

  return (
    <dialog
      ref={ref}
      className={`sheet${className ? ` ${className}` : ''}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        closeRef.current();
      }}
      onClick={onBackdropClick}
    >
      <header className="sheet-header">
        <h2 id={titleId} className={hideTitle ? 'visually-hidden' : undefined}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Close" onClick={() => closeRef.current()}>
          <CloseIcon />
        </button>
      </header>
      <div className="sheet-content">{children}</div>
      {footer ? <footer className="sheet-footer">{footer}</footer> : null}
      <ToastOutlet />
    </dialog>
  );
}
