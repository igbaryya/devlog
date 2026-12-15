import type { ReactNode } from 'react';
import { Modal as GlassModal } from 'glisse';

type Props = { open: boolean; title: string; footer?: ReactNode; className?: string; onClose: () => void; children: ReactNode };

/** A modal dialog on glass. Its content starts fresh each time it opens. */
export function Modal({ open, title, footer, className, onClose, children }: Props) {
  return (
    <GlassModal size="md" open={open} title={title} footer={footer} className={className} onOpenChange={(next) => !next && onClose()}>
      {children}
    </GlassModal>
  );
}
