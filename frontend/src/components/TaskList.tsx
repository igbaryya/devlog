import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react';
import { QuickAdd } from '@/components/QuickAdd';
import { SubtaskList } from '@/components/SubtaskList';
import { PriorityMenu, StatusMenu } from '@/components/TaskMenus';
import { DueDate, SubtaskCount } from '@/components/TaskMeta';
import { useFlip } from '@/hooks/useFlip';
import type { TaskActions } from '@/hooks/useTasks';
import type { Task } from '@/lib/api';
import { nextSort, sortTasks, type SortColumn, type TaskSort } from '@/lib/tasks';

const COLUMNS = 'grid grid-cols-[1.75rem_5.5rem_minmax(0,1fr)_7.5rem_9rem_5.5rem] items-center gap-2 px-3';

type Props = {
  tasks: Task[];
  actions: TaskActions;
  openId: string | null;
  onOpen: (id: string) => void;
  sort: TaskSort | null;
  onSort: (sort: TaskSort | null) => void;
};

export function TaskList({ tasks, actions, openId, onOpen, sort, onSort }: Props) {
  const list = useRef<HTMLDivElement>(null);
  useFlip(list);
  const header = (column: SortColumn) => ({ sort: sort?.column === column ? sort : null, onPress: () => onSort(nextSort(sort, column)) });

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
        {sortTasks(tasks, sort).map((task) => (
          <TaskRow key={task.id} task={task} actions={actions} open={openId === task.id} onOpen={() => onOpen(task.id)} />
        ))}
        <div className="px-2 py-1.5">
          <QuickAdd label="Add task" placeholder="What needs to happen?" onAdd={(title) => actions.create({ title })} />
        </div>
      </div>
    </div>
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
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          aria-label={`Subtasks of ${task.id}`}
          className={`flex size-6 items-center justify-center rounded-md transition-colors hover:bg-muted hover:text-foreground ${task.subtasks.length ? 'text-muted-foreground' : 'text-muted-foreground/40'}`}
        >
          <ChevronRight size={14} className={`transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`} />
        </button>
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
          <div className="max-w-xl pb-3 pl-9">
            <SubtaskList task={task} actions={actions} />
          </div>
        </div>
      </div>
    </div>
  );
}
