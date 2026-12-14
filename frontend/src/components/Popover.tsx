import { cloneElement, useId, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEventHandler, type ReactElement, type ReactNode } from 'react';
import { Glass } from 'glisse';

/**
 * Makes `trigger` open a pane of glass under itself. It is a native popover: the browser closes it on Escape or a click
 * elsewhere, gives focus back to the button, and keeps it above everything, side panel and dialogs included.
 */
export function Popover({ label, role, trigger, onOpen, onKeyDown, children }: {
  label: string;
  role: 'menu' | 'dialog';
  trigger: ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>;
  onOpen?: () => void;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
  children: ReactNode;
}) {
  const id = useId();
  const anchor = `--popover-${id.replace(/\W/g, '')}`;

  return (
    <>
      {cloneElement(trigger, {
        type: 'button',
        'aria-label': label,
        title: label,
        popoverTarget: id,
        style: { anchorName: anchor } as CSSProperties,
        onClick: (e) => e.stopPropagation(),
      })}
      <div
        id={id}
        popover="auto"
        role={role}
        aria-label={label}
        tabIndex={-1}
        onBeforeToggle={(e) => e.newState === 'open' && onOpen?.()}
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
        style={{ positionAnchor: anchor } as CSSProperties}
        className="popover text-foreground"
      >
        <Glass className="glass-panel min-w-44 rounded-2xl">
          <div className="max-h-[min(30rem,80dvh)] overflow-y-auto p-1.5">{children}</div>
        </Glass>
      </div>
    </>
  );
}
