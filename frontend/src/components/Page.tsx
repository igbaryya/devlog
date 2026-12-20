import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Button, ScrollArea } from 'glisse';
import { ActivityButton } from '@/components/ActivityButton';
import { NotificationsButton } from '@/components/NotificationsButton';
import { useProject } from '@/hooks/useProject';
import { shortcutLabel } from '@/hooks/useShortcut';

type Props = { title: string; actions?: ReactNode; width?: string; ownSearch?: boolean; children: ReactNode };

/** Room on the bar for the project's buttons, which are at the window's edge, less what lies between the page's column and that edge
 * (`100cqw` is the bar's width, `100%` the column's): on a wide window, the actions end where the column does. */
const BUTTONS_ROOM = {
  all: 'xl:pr-[max(0px,7.75rem_-_(100cqw_-_100%)_/_2)]',
  notifications: 'xl:pr-[max(0px,2.75rem_-_(100cqw_-_100%)_/_2)]',
};

/** A page of a project: its name and what can be done on it, on a bar that stays while the rest scrolls under it. Where the
 * window has no room for both, the actions get a row of their own. A page with its own search among the actions keeps the bar
 * for them: the project's search and activity aren't on it, only the notifications, which are on every page. */
export function Page({ title, actions, width = '', ownSearch = false, children }: Props) {
  const { project } = useProject();
  return (
    <div className={`relative flex h-full flex-col ${actions ? 'max-xl:[--page-bar:7.25rem]' : ''}`}>
      <title>{title === project.name ? title : `${title} · ${project.name}`}</title>
      <header className="page-gutters pointer-events-none absolute inset-x-0 top-0 z-10 @container print:hidden">
        <div className={`mx-auto ${width}`}>
          <div className={`flex min-h-(--page-bar) flex-wrap items-center justify-between gap-x-6 ${ownSearch ? BUTTONS_ROOM.notifications : BUTTONS_ROOM.all}`}>
            <h1 className={`min-w-0 truncate text-xl font-semibold tracking-tight max-md:pl-11 ${ownSearch ? 'max-xl:pr-11' : 'max-xl:pr-31'} ${actions ? 'max-xl:w-full max-xl:pt-3.5' : ''}`}>{title}</h1>
            {actions && <div className="pointer-events-auto flex items-center gap-2 max-xl:page-bleed max-xl:overflow-x-auto max-xl:pt-1 max-xl:pb-3">{actions}</div>}
          </div>
        </div>
        <ProjectButtons ownSearch={ownSearch} />
      </header>
      <ScrollArea bar="var(--page-bar)" className="page-scroll min-h-0">
        <div className="page-gutters pt-2 pb-10">
          <div className={`mx-auto animate-rise ${width}`}>{children}</div>
        </div>
      </ScrollArea>
    </div>
  );
}

/** What is at the end of the bar, in the same place whatever the page's width. The notifications come last, so they are in the
 * same place on every page. */
function ProjectButtons({ ownSearch }: { ownSearch: boolean }) {
  const { openSearch } = useProject();
  return (
    <div className="pointer-events-auto absolute top-0 right-(--gutter) flex h-18 items-center gap-2">
      {!ownSearch && (
        <>
          <Button size="md" icon={<Search />} aria-label="Search" aria-keyshortcuts="Meta+K Control+K" title={`Search ${shortcutLabel('K')}`} onClick={openSearch} />
          <ActivityButton />
        </>
      )}
      <NotificationsButton />
    </div>
  );
}
