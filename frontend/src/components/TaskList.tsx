import { useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { QuickAdd } from '@/components/QuickAdd';
import { SubtaskList } from '@/components/SubtaskList';
import { PriorityMenu, StatusMenu } from '@/components/TaskMenus';
import { DueDate, SubtaskCount } from '@/components/TaskMeta';
import { useFlip } from '@/hooks/useFlip';
import type { TaskActions } from '@/hooks/useTasks';
import type { Task } from '@/lib/api';
import { inListOrder } from '@/lib/tasks';

const COLUMNS = 'grid grid-cols-[1.75rem_5.5rem_minmax(0,1fr)_7.5rem_9rem_5.5rem] items-center gap-2 px-3';

type Props = { tasks: Task[]; actions: TaskActions; openId: string | null; onOpen: (id: string) => void };

export function TaskList({ tasks, actions, openId, onOpen }: Props) {
  const list = useRef<HTMLDivElement>(null);
  useFlip(list);

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
      <div ref={list} className="relative min-w-[46rem]">
        <div className={`${COLUMNS} border-b border-border py-2.5 text-xs font-medium text-muted-foreground`}>
          <span />
          <span>ID</span>
          <span>Title</span>
          <span className="px-2">Priority</span>
          <span className="px-2">Status</span>
          <span>Due</span>
        </div>
        {inListOrder(tasks).map((task) => (
          <TaskRow key={task.id} task={task} actions={actions} open={openId === task.id} onOpen={() => onOpen(task.id)} />
        ))}
        <div className="px-2 py-1.5">
          <QuickAdd label="Add task" placeholder="What needs to happen?" onAdd={(title) => actions.create({ title })} />
        </div>
      </div>
    </div>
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
