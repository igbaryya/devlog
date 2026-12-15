import { useState, type KeyboardEvent } from 'react';
import { AddButton } from '@/components/AddButton';
import { inputClass } from '@/lib/formClasses';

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

  if (title === null) return <AddButton label={label} onClick={() => setTitle('')} />;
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
      className={`${inputClass} animate-fade`}
    />
  );
}
