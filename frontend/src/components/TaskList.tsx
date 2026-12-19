import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, Folder, FolderOpen } from 'lucide-react';
import { InlineName } from '@/components/InlineName';
import { QuickAdd } from '@/components/QuickAdd';
import { SubtaskList } from '@/components/SubtaskList';
import { PriorityMenu, StatusMenu } from '@/components/TaskMenus';
import { DueDate, SubtaskCount } from '@/components/TaskMeta';
import { useFlip } from '@/hooks/useFlip';
import type { TaskActions } from '@/hooks/useTasks';
import type { Task } from '@/lib/api';
import {
  DEFAULT_GROUP, GROUP_MAX_LENGTH, groupTasks, nextSort, percent, progressOf, sortTasks, statusCounts, type Progress, type SortColumn, type TaskGroup, type TaskSort,
} from '@/lib/tasks';

/** Indented further than the group headers, so the tasks sit under their group. */
const COLUMNS = 'grid grid-cols-[1.75rem_5.5rem_minmax(0,1fr)_7.5rem_9rem_5.5rem] items-center gap-2 pr-3 pl-10';

type Props = {
  tasks: Task[];
  /** Also what the search and filter hide: a group's progress is all of its work. */
  allTasks: Task[];
  actions: TaskActions;
  openId: string | null;
  onOpen: (id: string) => void;
  sort: TaskSort | null;
  onSort: (sort: TaskSort | null) => void;
};

export function TaskList({ tasks, allTasks, actions, openId, onOpen, sort, onSort }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const [folded, setFolded] = useState<string[]>([]);
  useFlip(list);
  const header = (column: SortColumn) => ({ sort: sort?.column === column ? sort : null, onPress: () => onSort(nextSort(sort, column)) });
  const toggle = (group: string) => setFolded(folded.includes(group) ? folded.filter((name) => name !== group) : [...folded, group]);
  const progress = (group: string) => progressOf(statusCounts(allTasks.filter((task) => task.group === group)));

  return (
    <div className="pane overflow-x-auto">
      <div ref={list} className="relative min-w-[46rem]">
        <div className={`${COLUMNS} border-b border-border py-1.5 text-xs font-medium text-muted-foreground`}>
          <span />
          <ColumnHeader label="ID" className="-ml-2" {...header('id')} />
          <ColumnHeader label="Title" className="-ml-2" {...header('title')} />
          <ColumnHeader label="Priority" {...header('priority')} />
          <ColumnHeader label="Status" {...header('status')} />
          <ColumnHeader label="Due" className="-ml-2" {...header('due')} />
        </div>
        {groupTasks(sortTasks(tasks, sort)).map(({ group, tasks }) => (
          <section key={group} aria-label={group} className="border-border/70 not-last:border-b">
            <GroupHeader group={group} tasks={tasks} progress={progress(group)} actions={actions} folded={folded.includes(group)} onToggle={() => toggle(group)} />
            {!folded.includes(group) && (
              <>
                {tasks.map((task) => (
                  <TaskRow key={task.id} task={task} actions={actions} open={openId === task.id} onOpen={() => onOpen(task.id)} />
                ))}
                <div className={`${COLUMNS} py-1.5`}>
                  <div className="col-span-full -ml-0.5">
                    <QuickAdd label="Add task" placeholder="What needs to happen?" onAdd={(title) => actions.create({ title, group })} />
                  </div>
                </div>
              </>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

type GroupHeaderProps = TaskGroup & { progress: Progress; actions: TaskActions; folded: boolean; onToggle: () => void };

/** Names the tasks under it. The name is edited right here, also that of the tasks in no group: naming them makes them one. */
function GroupHeader({ group, tasks, progress, actions, folded, onToggle }: GroupHeaderProps) {
  const Icon = folded ? Folder : FolderOpen;
  return (
    <div data-flip={`group:${group}`} className={`relative isolate flex items-center gap-2 overflow-hidden border-border/70 bg-card px-3 py-1.5 ${folded ? '' : 'border-b'}`}>
      <ProgressFill progress={progress} />
      <FoldButton open={!folded} label={`Tasks in ${group}`} onToggle={onToggle} className="text-muted-foreground" />
      <Icon size={14} aria-hidden className="shrink-0 text-muted-foreground" />
      <InlineName
        name={group}
        label={`Name of the group ${group}`}
        maxLength={GROUP_MAX_LENGTH}
        onRename={(name) => actions.renameGroup(group, name)}
        className={`-mx-0.5 field-sizing-content max-w-full min-w-8 rounded-md px-1.5 py-0.5 text-sm font-medium hover:bg-muted focus:bg-muted ${group === DEFAULT_GROUP ? 'text-muted-foreground' : ''}`}
      />
      <span className="text-sm text-muted-foreground tabular-nums">{tasks.length}</span>
      {progress.total > 0 && (
        <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums" title={progress.summary}>
          {progress.left ? `${Math.ceil(percent(progress.left, progress.total))}% left` : 'All done'}
        </span>
      )}
    </div>
  );
}

/** Behind the header, its width the share that is done, then under way: each in its status's colour, as on the rows' icons. */
function ProgressFill({ progress: { total, done, moving } }: { progress: Progress }) {
  const width = (n: number) => ({ width: `${percent(n, total)}%` });
  return (
    <div aria-hidden className="absolute inset-0 -z-10 flex">
      <div className="bg-status-done/22 transition-[width] duration-500 ease-settle" style={width(done)} />
      <div className="bg-status-in-progress/20 transition-[width] duration-500 ease-settle" style={width(moving)} />
    </div>
  );
}

function FoldButton({ open, label, onToggle, className }: { open: boolean; label: string; onToggle: () => void; className: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-label={label}
      className={`flex size-6 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-muted hover:text-foreground ${className}`}
    >
      <ChevronRight size={14} className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
    </button>
  );
}

/** Sorts by its column. The arrow says which way; on a column that isn't sorted it only shows on the way to pressing it. */
function ColumnHeader({ label, sort, onPress, className = '' }: { label: string; sort: TaskSort | null; onPress: () => void; className?: string }) {
  const Arrow = sort?.descending ? ArrowDown : ArrowUp;
  return (
    <button
      type="button"
      onClick={onPress}
      title={`Sort by ${label}`}
      className={`group inline-flex h-7 items-center gap-1 justify-self-start rounded-lg px-2 transition-colors hover:bg-muted hover:text-foreground ${sort ? 'text-foreground' : ''} ${className}`}
    >
      {label}
      {sort && <span className="sr-only">{sort.descending ? 'descending' : 'ascending'}</span>}
      <Arrow size={12} aria-hidden className={sort ? '' : 'opacity-0 transition-opacity group-hover:opacity-50 group-focus-visible:opacity-50'} />
    </button>
  );
}

function TaskRow({ task, actions, open, onOpen }: { task: Task; actions: TaskActions; open: boolean; onOpen: () => void }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div data-flip={task.id} className="relative border-b border-border/70 bg-card">
      <div className={`${COLUMNS} py-1 transition-colors ${open ? 'bg-primary/7' : 'hover:bg-muted/50'}`}>
        <FoldButton open={expanded} label={`Subtasks of ${task.id}`} onToggle={() => setExpanded(!expanded)} className={task.subtasks.length ? 'text-muted-foreground' : 'text-muted-foreground/40'} />
        <span className="font-mono text-xs text-muted-foreground">{task.id}</span>
        <button type="button" onClick={onOpen} className="flex min-w-0 items-center gap-3 py-1.5 text-left text-sm">
          <span className={`truncate ${task.status === 'done' ? 'text-muted-foreground' : ''}`}>{task.title}</span>
          <SubtaskCount task={task} />
        </button>
        <PriorityMenu priority={task.priority} onChange={(priority) => actions.update(task.id, { priority })} />
        <StatusMenu status={task.status} onChange={(status) => actions.update(task.id, { status })} />
        <DueDate task={task} />
      </div>
      <div className="collapse-row" data-open={expanded}>
        <div>
          <div className="max-w-xl pb-3 pl-16">
            <SubtaskList task={task} actions={actions} />
          </div>
        </div>
      </div>
    </div>
  );
}
