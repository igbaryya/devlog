import { CalendarDays, ListChecks } from 'lucide-react';
import type { Task } from '@/lib/api';
import { doneSubtasks, isOverdue } from '@/lib/tasks';
import { formatShortDay } from '@/lib/time';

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
