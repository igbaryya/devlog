import type { ReactNode } from 'react';
import { useProject } from '@/hooks/useProject';

/** The project a page is about, the page's name, and what can be done on it. Also names the browser tab. */
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  const { project } = useProject();
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <title>{`${title} · ${project.name}`}</title>
      <div className="min-w-0">
        <p className="truncate text-sm text-muted-foreground">{project.name}</p>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
