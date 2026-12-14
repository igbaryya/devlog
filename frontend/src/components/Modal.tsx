import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useLinger } from '@/hooks/useLinger';
import { iconButtonClass } from '@/lib/formClasses';

const FADE_MS = 200;

/** A native modal dialog: the browser keeps focus inside and closes it on Escape. Its content starts fresh each time it opens. */
export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = useLinger(open || null, FADE_MS);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onMouseDown={(event) => event.target === dialog.current && onClose()}
      className="dialog w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-border bg-card text-foreground shadow-float"
    >
      {shown && (
        <div className="p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className={iconButtonClass}>
              <X size={16} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
