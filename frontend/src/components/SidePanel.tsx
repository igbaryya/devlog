import { Fragment, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Glass } from 'glisse';
import { useEscape } from '@/hooks/useEscape';
import { useLinger } from '@/hooks/useLinger';
import { iconButtonClass } from '@/lib/formClasses';

const SLIDE_MS = 260;

type Props<T> = { record: T | null; label: string; onClose: () => void; children: (record: T) => ReactNode };

/** The open task or bug, on a sheet of glass that slides in over the right edge. The page behind it stays usable: clicking another one switches to it. */
export function SidePanel<T extends { id: string }>({ record, label, onClose, children }: Props<T>) {
  const shown = useLinger(record, SLIDE_MS);
  useEscape(onClose);

  return (
    <aside
      aria-label={label}
      inert={!record}
      className={`fixed inset-y-2 right-2 z-30 w-[min(28rem,calc(100%-1rem))] transition-[translate,visibility] duration-[260ms] ease-settle ${record ? '' : 'invisible translate-x-[calc(100%+0.5rem)]'}`}
    >
      {shown && (
        <Glass className="glass-panel h-full rounded-[1.375rem]">
          <Fragment key={shown.id}>{children(shown)}</Fragment>
        </Glass>
      )}
    </aside>
  );
}

/** The ID with what can be done to it, above what scrolls. */
export function PanelLayout({ id, tools, onClose, children }: { id: string; tools: ReactNode; onClose: () => void; children: ReactNode }) {
  return (
    <div className="flex h-full animate-fade flex-col">
      <header className="flex items-center justify-between gap-2 px-6 pt-4">
        <span className="font-mono text-xs text-muted-foreground">{id}</span>
        <div className="flex">
          {tools}
          <button type="button" onClick={onClose} aria-label="Close" className={iconButtonClass}><X size={16} /></button>
        </div>
      </header>
      <div className="flex-1 space-y-7 overflow-y-auto px-6 pt-1 pb-10">{children}</div>
    </div>
  );
}

export function PanelSection({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 flex items-baseline justify-between text-sm font-medium">
        {title} {aside && <span className="text-xs font-normal text-muted-foreground tabular-nums">{aside}</span>}
      </h3>
      {children}
    </section>
  );
}
