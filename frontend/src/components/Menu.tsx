import { useId, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { Check } from 'lucide-react';

/**
 * A button that opens a list under itself. It is a native popover: the browser closes it on Escape or a click elsewhere,
 * gives focus back to the button, and keeps it above everything, side panel and dialogs included.
 */
export function Menu({ label, trigger, className, children }: {
  label: string;
  trigger: ReactNode;
  className: string;
  children: ReactNode;
}) {
  const id = useId();
  const anchor = `--menu-${id.replace(/\W/g, '')}`;
  const list = useRef<HTMLDivElement>(null);

  const moveFocus = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const items = [...list.current!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + step + items.length) % items.length]?.focus();
  };

  return (
    <>
      <button type="button" aria-label={label} title={label} popoverTarget={id} className={className} style={{ anchorName: anchor } as CSSProperties} onClick={(e) => e.stopPropagation()}>
        {trigger}
      </button>
      <div
        ref={list}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={moveFocus}
        onClick={(e) => e.stopPropagation()}
        style={{ positionAnchor: anchor } as CSSProperties}
        className="popover max-h-[min(30rem,80dvh)] min-w-44 overflow-y-auto rounded-xl border border-border bg-card p-1 text-foreground shadow-float"
      >
        {children}
      </div>
    </>
  );
}

/** Choosing an item closes the menu, unless it is one of several that can be set in a row (`keepOpen`). */
export function MenuItem({ icon, selected, keepOpen, onSelect, children }: {
  icon?: ReactNode;
  selected?: boolean;
  keepOpen?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  const select = (event: MouseEvent<HTMLElement>) => {
    if (!keepOpen) event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
    onSelect();
  };

  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={!!selected}
      onClick={select}
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {selected && <Check size={14} className="shrink-0 text-muted-foreground" />}
    </button>
  );
}
