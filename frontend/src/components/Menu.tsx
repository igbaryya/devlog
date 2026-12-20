import { useState, type ButtonHTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Popover } from '@/components/Popover';
import { inputClass } from '@/lib/formClasses';
import { closePopover } from '@/lib/popover';

/** Moves between the items with the arrow keys, round from the last to the first. */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
  const at = items.indexOf(document.activeElement as HTMLElement);
  items[(at + step + items.length) % items.length]?.focus();
}

/** Makes `trigger` open a list of choices under itself. */
export function Menu({ label, trigger, children }: {
  label: string;
  trigger: ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>;
  children: ReactNode;
}) {
  return <Popover label={label} role="menu" trigger={trigger} onKeyDown={moveFocus}>{children}</Popover>;
}

/** A choice that can be the current one (`selected`), or something to do. Choosing it closes the menu, unless it is one of several that can be set in a row (`keepOpen`). */
export function MenuItem({ icon, selected, keepOpen, onSelect, children }: {
  icon?: ReactNode;
  selected?: boolean;
  keepOpen?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  const select = (event: MouseEvent<HTMLElement>) => {
    if (!keepOpen) closePopover(event.currentTarget);
    onSelect();
  };

  return (
    <button
      type="button"
      role={selected === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={selected}
      onClick={select}
      className="flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {selected && <Check size={14} className="shrink-0 text-muted-foreground" />}
    </button>
  );
}

/** Under the choices, a field for one that isn't there yet, such as a new group: Enter adds what was typed and closes the menu. */
export function MenuInput({ label, maxLength, onAdd }: { label: string; maxLength: number; onAdd: (name: string) => void }) {
  const [name, setName] = useState('');

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    // In a form, such as the one for a new task, Enter would send the form.
    event.preventDefault();
    if (!name.trim()) return;
    closePopover(event.currentTarget);
    setName('');
    onAdd(name.trim());
  };

  return (
    <input
      value={name}
      onChange={(e) => setName(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={label}
      aria-label={label}
      maxLength={maxLength}
      className={`${inputClass} mt-1`}
    />
  );
}
