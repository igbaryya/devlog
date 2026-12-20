import { Link } from 'react-router-dom';
import { BugStatusIcon } from '@/components/BugIcons';
import { GhostScroll } from '@/components/GhostScroll';
import { Markdown } from '@/components/Markdown';
import { ReleaseStatusIcon } from '@/components/ReleaseIcons';
import { VersionChip } from '@/components/ReleaseMenus';
import { StatusIcon } from '@/components/TaskIcons';
import type { Bug, Release, ReleaseStatus, Task } from '@/lib/api';
import { formatWindow, releaseStatusLabel, releaseTiming, shipped, workIn, type ReleaseWork, type Timing } from '@/lib/milestones';
import { percent } from '@/lib/tasks';

const STRIPE: Record<ReleaseStatus, string> = {
  live: 'bg-status-done',
  'in-progress': 'bg-status-in-progress',
  planned: 'bg-status-todo/35',
};

const TONE: Record<Timing['tone'], string> = { live: 'text-status-done', late: 'font-medium text-destructive', 'on-time': '' };

/** As many of its tasks and bugs as a card shows; the panel has them all. */
const SHOWN_WORK = 5;

type Props = { slug: string; releases: Release[]; tasks: Task[]; bugs: Bug[]; openId: string | null; onOpen: (id: string) => void };

/** A milestone's releases in the order they are planned, each on a card with where it stands, what is in it, and its notes. */
export function ReleaseList({ slug, releases, tasks, bugs, openId, onOpen }: Props) {
  if (!releases.length) return <NoReleases />;
  return (
    <ol className="space-y-3">
      {releases.map((release) => (
        <li key={release.id}>
          <ReleaseCard slug={slug} release={release} work={workIn(release.id, tasks, bugs)} open={release.id === openId} onOpen={() => onOpen(release.id)} />
        </li>
      ))}
    </ol>
  );
}

type CardProps = { slug: string; release: Release; work: ReleaseWork; open: boolean; onOpen: () => void };

function ReleaseCard({ slug, release, work, open, onOpen }: CardProps) {
  const window = formatWindow(release.start, release.end);
  const timing = releaseTiming(release);
  return (
    <article className={`pane relative overflow-hidden py-4 pr-5 pl-6 transition-shadow duration-200 hover:shadow-lift ${open ? 'ring-2 ring-primary/25' : ''}`}>
      <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${STRIPE[release.status]}`} />
      <header className="flex items-start gap-3">
        <span className="mt-1"><ReleaseStatusIcon status={release.status} size={18} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <button type="button" onClick={onOpen} aria-pressed={open} className="text-left font-serif text-lg leading-snug font-semibold tracking-tight transition-colors hover:text-primary">
              {release.title}
            </button>
            <VersionChip version={release.version} />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            <span>{releaseStatusLabel(release.status)}</span>
            {window && <span className="tabular-nums">{window}</span>}
            {timing && <span className={TONE[timing.tone]}>{timing.text}</span>}
          </p>
        </div>
        <span className="mt-1 font-mono text-[11px] text-muted-foreground">{release.id}</span>
      </header>
      <div className="ml-[1.875rem]">
        <WorkMeter work={work} />
        <WorkLinks slug={slug} work={work} onMore={onOpen} />
        {release.notes && <Notes notes={release.notes} />}
      </div>
    </article>
  );
}

/** How much of what is in it has shipped: done tasks and fixed bugs. Nothing while it is empty. */
function WorkMeter({ work }: { work: ReleaseWork }) {
  const total = work.tasks.length + work.bugs.length;
  if (!total) return null;
  const done = shipped(work);
  const finished = done.tasks.length + done.bugs.length;
  return (
    <div className="mt-3 flex items-center gap-3">
      <div role="img" aria-label={`${finished} of ${total} shipped`} className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/10">
        <div className="h-full rounded-full bg-status-done transition-[width] duration-500 ease-settle" style={{ width: `${percent(finished, total)}%` }} />
      </div>
      <span className="text-xs text-muted-foreground tabular-nums">{finished} of {total} shipped</span>
    </div>
  );
}

function WorkLinks({ slug, work, onMore }: { slug: string; work: ReleaseWork; onMore: () => void }) {
  const items = [
    ...work.tasks.map((task) => ({ id: task.id, title: task.title, to: `/${slug}/tasks?task=${task.id}`, icon: <StatusIcon status={task.status} /> })),
    ...work.bugs.map((bug) => ({ id: bug.id, title: bug.title, to: `/${slug}/bugs?bug=${bug.id}`, icon: <BugStatusIcon status={bug.status} /> })),
  ];
  if (!items.length) return null;
  const more = items.length - SHOWN_WORK;
  return (
    <ul className="-mx-2 mt-2">
      {items.slice(0, SHOWN_WORK).map(({ id, title, to, icon }) => (
        <li key={id}>
          <Link to={to} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm transition-colors hover:bg-muted">
            {icon}
            <span className="min-w-0 flex-1 truncate">{title}</span>
            <span className="font-mono text-[11px] text-muted-foreground">{id}</span>
          </Link>
        </li>
      ))}
      {more > 0 && (
        <li>
          <button type="button" onClick={onMore} className="rounded-lg px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            and {more} more
          </button>
        </li>
      )}
    </ul>
  );
}

function Notes({ notes }: { notes: string }) {
  return (
    <div className="mt-3 border-t border-border pt-3">
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">Release notes</p>
      <GhostScroll height="max-h-60"><Markdown>{notes}</Markdown></GhostScroll>
    </div>
  );
}

function NoReleases() {
  return (
    <div className="pane border-dashed px-6 py-12 text-center">
      <p className="font-serif text-xl">No releases yet</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        Plan the steps to the goal as releases, each with its window and the version it goes live as. Your agents put their tasks and bugs in them.
      </p>
    </div>
  );
}
