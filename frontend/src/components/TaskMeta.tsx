import { CalendarDays, Folder, ListChecks } from 'lucide-react';
import type { Task } from '@/lib/api';
import { DEFAULT_GROUP, doneSubtasks, isOverdue } from '@/lib/tasks';
import { formatShortDay } from '@/lib/time';

/** Nothing for a task in no group: on a board without groups, every card would say so. */
export function GroupChip({ task }: { task: Task }) {
  if (task.group === DEFAULT_GROUP) return null;
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground" title={`Group: ${task.group}`}>
      <Folder size={12} className="shrink-0" /> <span className="truncate">{task.group}</span>
    </span>
  );
}

export function DueDate({ task }: { task: Task }) {
  if (!task.due) return null;
  const overdue = isOverdue(task);
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${overdue ? 'font-medium text-destructive' : 'text-muted-foreground'}`} title={overdue ? 'Overdue' : 'Due date'}>
      <CalendarDays size={12} /> {formatShortDay(task.due)}
    </span>
  );
}

export function SubtaskCount({ task }: { task: Task }) {
  if (!task.subtasks.length) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums" title="Subtasks done">
      <ListChecks size={12} /> {doneSubtasks(task)}/{task.subtasks.length}
    </span>
  );
}
