import { useState, type KeyboardEvent } from 'react';
import { Plus } from 'lucide-react';

/** "+ Add …" that turns into a field. Enter adds and stays open for the next one; Escape or leaving it empty closes it. */
export function QuickAdd({ label, placeholder, onAdd }: { label: string; placeholder: string; onAdd: (title: string) => Promise<boolean> }) {
  const [title, setTitle] = useState<string | null>(null);

  const add = async () => {
    const text = title?.trim();
    if (text && (await onAdd(text))) setTitle('');
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') void add();
    if (event.key === 'Escape') setTitle(null);
  };

  if (title === null) {
    return (
      <button type="button" onClick={() => setTitle('')} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
        <Plus size={14} /> {label}
      </button>
    );
  }
  return (
    <input
      autoFocus
      value={title}
      onChange={(e) => setTitle(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => !title.trim() && setTitle(null)}
      placeholder={placeholder}
      aria-label={label}
      maxLength={300}
      className="w-full animate-fade rounded-lg border border-input bg-card px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-3 focus:ring-primary/15"
    />
  );
}
