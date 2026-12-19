import { useState } from 'react';
import { CalendarDays, ListTodo } from 'lucide-react';
import { SearchField } from 'glisse';
import { ChangeList } from '@/components/ChangeList';
import { Page } from '@/components/Page';
import { Segmented, type SegmentOption } from '@/components/Segmented';
import { LoadError, TextSkeleton } from '@/components/Skeleton';
import { StatusIcon } from '@/components/TaskIcons';
import { TaskPanel } from '@/components/TaskPanel';
import { useOpenRecord } from '@/hooks/useOpenRecord';
import { useProject } from '@/hooks/useProject';
import { useStoredView } from '@/hooks/useStoredView';
import { useTasks, type TaskActions } from '@/hooks/useTasks';
import type { ChangelogEntry, Task } from '@/lib/api';
import { byDay, countChanges, datedByline, findChanges, type TaskChanges } from '@/lib/changelog';
import { actorLabel } from '@/lib/tasks';
import { dayName, formatLongDay } from '@/lib/time';

type View = 'days' | 'tasks';

const VIEWS: SegmentOption<View>[] = [
  { value: 'days', label: 'By day', icon: <CalendarDays size={14} /> },
  { value: 'tasks', label: 'By task', icon: <ListTodo size={14} /> },
];

/** Every change in the project with the task it was made for: what a day brought, or what a task took. */
export function Changelog() {
  const { project, version } = useProject();
  const { tasks, groups, actions, error, loading } = useTasks(project.slug, version);
  const { openId, openRecord: openTask, open } = useOpenRecord(tasks, 'task');
  const [view, setView] = useStoredView('devlog-changelog-view', VIEWS);
  const [search, setSearch] = useState('');

  const changes = findChanges(tasks, search);
  const viewProps = { changes, actions, openId, onOpen: open };

  return (
    <>
      <Page
        title="Changelog"
        width="max-w-7xl"
        ownSearch
        actions={
          <>
            <SearchField size="md" className="min-w-40" aria-label="Search changes" value={search} onValueChange={setSearch} />
            <Segmented label="View" value={view} options={VIEWS} onChange={setView} />
          </>
        }
      >
        {error && <LoadError message={error} />}
        {loading && <TextSkeleton />}
        {!loading && !error && !changes.length && <NoChanges searching={search.trim() !== ''} />}
        <div key={view} className="animate-rise">
          {view === 'days' ? <ByDay {...viewProps} /> : <ByTask {...viewProps} />}
        </div>
      </Page>
      <TaskPanel task={openTask} groups={groups} actions={actions} onClose={() => open(null)} />
    </>
  );
}

type ViewProps = { changes: TaskChanges[]; actions: TaskActions; openId: string | null; onOpen: (id: string) => void };

/** The day is in the heading, so a change only says who made it. */
const authorOf = ({ by }: ChangelogEntry) => actorLabel(by);

function ByDay({ changes, ...rest }: ViewProps) {
  return (
    <div className="space-y-8">
      {byDay(changes).map(({ date, changes: onDay }) => (
        <section key={date} className="grid items-start gap-x-6 gap-y-3 md:grid-cols-[8.5rem_minmax(0,1fr)]">
          <DayHeading date={date} count={countChanges(onDay)} />
          <div className="pane divide-y divide-border px-4 *:py-4">
            {onDay.map((change) => <TaskWithChanges key={change.task.id} {...change} byline={authorOf} {...rest} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function DayHeading({ date, count }: { date: string | null; count: number }) {
  return (
    <div className="md:sticky md:top-0 md:pt-4">
      <h2>
        <span className="block text-sm text-muted-foreground">{date ? dayName(date) : 'No date'}</span>
        {date && <span className="block font-serif text-xl leading-tight font-semibold tracking-tight">{formatLongDay(date)}</span>}
      </h2>
      <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">{count} {count === 1 ? 'change' : 'changes'}</p>
    </div>
  );
}

function ByTask({ changes, ...rest }: ViewProps) {
  return (
    <div className="space-y-4">
      {changes.map((change) => (
        <div key={change.task.id} className="pane p-4"><TaskWithChanges {...change} byline={datedByline} {...rest} /></div>
      ))}
    </div>
  );
}

type TaskWithChangesProps = TaskChanges & { byline: (entry: ChangelogEntry) => string; actions: TaskActions; openId: string | null; onOpen: (id: string) => void };

/** A task and, hanging from it on a line, changes made for it. */
function TaskWithChanges({ task, entries, byline, actions, openId, onOpen }: TaskWithChangesProps) {
  return (
    <section>
      <TaskButton task={task} open={task.id === openId} onOpen={() => onOpen(task.id)} />
      <div className="mt-1 ml-[0.9375rem] border-l border-border pl-2">
        <ChangeList ownerId={task.id} entries={entries} byline={byline} actions={actions} />
      </div>
    </section>
  );
}

function TaskButton({ task, open, onOpen }: { task: Task; open: boolean; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} aria-pressed={open} className={`flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted ${open ? 'bg-muted' : ''}`}>
      <span className="mt-0.5"><StatusIcon status={task.status} /></span>
      <span className="min-w-0 flex-1 text-sm leading-snug font-medium break-words">{task.title}</span>
      <span className="mt-0.5 font-mono text-[11px] text-muted-foreground">{task.id}</span>
    </button>
  );
}

function NoChanges({ searching }: { searching: boolean }) {
  if (searching) return <p className="text-sm text-muted-foreground">No change has these words in its text, commits or task.</p>;
  return (
    <div className="pane border-dashed px-6 py-16 text-center">
      <p className="font-serif text-xl">Nothing in the changelog yet</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        Your agent logs here what it changed for a task, with the commits. You can add a change yourself: open the task and choose Add change.
      </p>
    </div>
  );
}
