import type { ReactNode } from 'react';
import { ScrollArea } from 'glisse';
import { useProject } from '@/hooks/useProject';

/** A page of a project: its name and what can be done on it, on a bar that stays while the rest scrolls under it. */
export function Page({ title, actions, width = '', children }: { title: string; actions?: ReactNode; width?: string; children: ReactNode }) {
  const { project } = useProject();
  return (
    <div className={`relative flex h-full flex-col ${actions ? 'max-md:[--page-bar:7.25rem]' : ''}`}>
      <title>{title === project.name ? title : `${title} · ${project.name}`}</title>
      <header className="page-gutters pointer-events-none absolute inset-x-0 top-0 z-10">
        <div className={`mx-auto flex min-h-(--page-bar) flex-wrap items-center justify-between gap-x-6 ${width}`}>
          <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight max-md:w-full max-md:pt-3.5 max-md:pl-11">{title}</h1>
          {actions && <div className="pointer-events-auto flex items-center gap-2 max-md:page-bleed max-md:overflow-x-auto max-md:pt-1 max-md:pb-3">{actions}</div>}
        </div>
      </header>
      <ScrollArea bar="var(--page-bar)" className="min-h-0">
        <div className="page-gutters pt-2 pb-10">
          <div className={`mx-auto animate-rise ${width}`}>{children}</div>
        </div>
      </ScrollArea>
    </div>
  );
}
