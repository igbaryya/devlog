import { ChevronRight } from 'lucide-react';

/** Opens and closes what is under a row: a group's rows, or a row's own details. */
export function FoldButton({ open, label, onToggle, className }: { open: boolean; label: string; onToggle: () => void; className: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-label={label}
      className={`flex size-6 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-muted hover:text-foreground ${className}`}
    >
      <ChevronRight size={14} className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
    </button>
  );
}
