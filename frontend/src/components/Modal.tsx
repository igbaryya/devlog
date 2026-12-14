import type { ReactNode } from 'react';
import { Modal as GlassModal } from 'glisse';

/** A modal dialog on glass. Its content starts fresh each time it opens. */
export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  return (
    <GlassModal size="md" open={open} title={title} onOpenChange={(next) => !next && onClose()}>
      {children}
    </GlassModal>
  );
}
