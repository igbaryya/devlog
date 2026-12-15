import { Plus } from 'lucide-react';

/** "+ Add …" at the edge of a list, in line with its rows. */
export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
      <Plus size={14} /> {label}
    </button>
  );
}
