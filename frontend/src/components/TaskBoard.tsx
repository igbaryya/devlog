import { useRef, useState, type HTMLAttributes } from 'react';
import { WaitingQuestions } from '@/components/QuestionList';
import { QuickAdd } from '@/components/QuickAdd';
import { PriorityIcon, StatusIcon } from '@/components/TaskIcons';
import { DueDate, GroupChip, SubtaskCount } from '@/components/TaskMeta';
import { useBoardDrag, type Drag } from '@/hooks/useBoardDrag';
import { useFlip } from '@/hooks/useFlip';
import type { TaskActions } from '@/hooks/useTasks';
import type { Task, TaskStatus } from '@/lib/api';
import { waitingQuestions } from '@/lib/questions';
import { DEFAULT_GROUP, STATUSES, tasksIn } from '@/lib/tasks';

/** Done grows forever; the board shows the latest and folds the rest. */
const DONE_SHOWN = 8;

type Props = { tasks: Task[]; actions: TaskActions; openId: string | null; onOpen: (id: string) => void };

export function TaskBoard({ tasks, actions, openId, onOpen }: Props) {
  const board = useRef<HTMLDivElement>(null);
  const { drag, cardProps, columnProps } = useBoardDrag((id, { status, beforeId }) =>
    // Done is sorted by when it was finished, so where the card was dropped in it means nothing.
    actions.update(id, status === 'done' ? { status } : { status, beforeId })
  );
  useFlip(board);

  return (
    <div className="page-bleed overflow-x-auto pb-4">
      <div ref={board} className="relative grid min-w-[87.75rem] grid-cols-6 items-start gap-3">
        {STATUSES.map(({ value, label }) => (
          <Column
            key={value}
            status={value}
            label={label}
            tasks={tasksIn(tasks, value)}
            drag={drag}
            dropProps={columnProps(value)}
            cardProps={cardProps}
            openId={openId}
            onOpen={onOpen}
            onAdd={(title) => actions.create({ title, status: value })}
          />
        ))}
      </div>
    </div>
  );
}

function Column({ status, label, tasks, drag, dropProps, cardProps, openId, onOpen, onAdd }: {
  status: TaskStatus;
  label: string;
  tasks: Task[];
  drag: Drag | null;
  dropProps: HTMLAttributes<HTMLElement>;
  cardProps: (task: Task) => HTMLAttributes<HTMLElement>;
  openId: string | null;
  onOpen: (id: string) => void;
  onAdd: (title: string) => Promise<boolean>;
}) {
  const [showAll, setShowAll] = useState(false);
  const isTarget = drag?.status === status;
  const hidden = status === 'done' && !showAll ? Math.max(0, tasks.length - DONE_SHOWN) : 0;
  const shown = hidden ? tasks.slice(0, DONE_SHOWN) : tasks;
  const gapBefore = isTarget ? (status === 'done' ? shown[0]?.id ?? null : drag.beforeId) : undefined;
  const gap = isTarget && <div key="gap" className="rounded-xl border border-dashed border-primary/40 bg-primary/5" style={{ height: drag.height }} />;

  return (
    <section
      {...dropProps}
      aria-label={label}
      className={`relative flex min-h-[calc(100dvh-var(--page-bar)-4rem)] flex-col gap-2 rounded-[1.25rem] border p-2 transition-colors duration-200 ${isTarget ? 'border-primary/25 bg-primary/10' : 'border-border/60 bg-pane/50'}`}
    >
      <h2 className="flex items-center gap-2 px-2 pt-1.5 pb-1 text-sm font-medium">
        <StatusIcon status={status} /> {label}
        <span className="text-muted-foreground tabular-nums">{tasks.length}</span>
      </h2>
      {shown.flatMap((task) => [
        gapBefore === task.id && gap,
        <TaskCard key={task.id} task={task} dragging={drag?.id === task.id} open={openId === task.id} onOpen={() => onOpen(task.id)} dragProps={cardProps(task)} />,
      ])}
      {gapBefore === null && gap}
      {hidden > 0 && (
        <button type="button" onClick={() => setShowAll(true)} className="rounded-lg px-2 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          Show {hidden} more
        </button>
      )}
      <QuickAdd label="Add task" placeholder="What needs to happen?" onAdd={onAdd} />
    </section>
  );
}

function TaskCard({ task, dragging, open, onOpen, dragProps }: { task: Task; dragging: boolean; open: boolean; onOpen: () => void; dragProps: HTMLAttributes<HTMLElement> }) {
  const finished = task.status === 'done';
  return (
    <article
      {...dragProps}
      data-flip={task.id}
      role="button"
      tabIndex={0}
      aria-label={`${task.id}: ${task.title}`}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      className={`relative animate-settle rounded-[0.875rem] border bg-card p-3 shadow-card transition-[box-shadow,border-color] duration-200 hover:shadow-lift ${dragging ? 'hidden' : ''} ${open ? 'border-primary/50' : 'border-border/70'}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-muted-foreground">{task.id}</span>
        <PriorityIcon priority={task.priority} />
      </div>
      <p className={`mt-1.5 text-sm leading-snug break-words ${finished ? 'text-muted-foreground' : ''}`}>{task.title}</p>
      {(task.group !== DEFAULT_GROUP || task.due || task.subtasks.length > 0 || waitingQuestions(task.questions).length > 0) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <WaitingQuestions questions={task.questions} />
          <GroupChip task={task} />
          {!finished && <DueDate task={task} />}
          <SubtaskCount task={task} />
        </div>
      )}
    </article>
  );
}
