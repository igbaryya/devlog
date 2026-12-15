import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Button, ScrollArea } from 'glisse';
import { ActivityButton } from '@/components/ActivityButton';
import { useProject } from '@/hooks/useProject';
import { SEARCH_SHORTCUT } from '@/hooks/useSearchShortcut';

/** A page of a project: its name and what can be done on it, on a bar that stays while the rest scrolls under it. Where the
 * window has no room for both, the actions get a row of their own. */
export function Page({ title, actions, width = '', children }: { title: string; actions?: ReactNode; width?: string; children: ReactNode }) {
  const { project } = useProject();
  return (
    <div className={`relative flex h-full flex-col ${actions ? 'max-xl:[--page-bar:7.25rem]' : ''}`}>
      <title>{title === project.name ? title : `${title} · ${project.name}`}</title>
      <header className="page-gutters pointer-events-none absolute inset-x-0 top-0 z-10">
        <div className={`mx-auto flex min-h-(--page-bar) flex-wrap items-center justify-between gap-x-6 xl:pr-21 ${width}`}>
          <h1 className={`min-w-0 truncate text-xl font-semibold tracking-tight max-xl:pr-21 max-md:pl-11 ${actions ? 'max-xl:w-full max-xl:pt-3.5' : ''}`}>{title}</h1>
          {actions && <div className="pointer-events-auto flex items-center gap-2 max-xl:page-bleed max-xl:overflow-x-auto max-xl:pt-1 max-xl:pb-3">{actions}</div>}
        </div>
        <ProjectButtons />
      </header>
      <ScrollArea bar="var(--page-bar)" className="page-scroll min-h-0">
        <div className="page-gutters pt-2 pb-10">
          <div className={`mx-auto animate-rise ${width}`}>{children}</div>
        </div>
      </ScrollArea>
    </div>
  );
}

/** What every page has at the end of its bar, in the same place whatever the page's width. */
function ProjectButtons() {
  const { openSearch } = useProject();
  return (
    <div className="pointer-events-auto absolute top-0 right-(--gutter) flex h-18 items-center gap-2">
      <Button size="md" icon={<Search />} aria-label="Search" aria-keyshortcuts="Meta+K Control+K" title={`Search ${SEARCH_SHORTCUT}`} onClick={openSearch} />
      <ActivityButton />
    </div>
  );
}
