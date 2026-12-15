import type { Task, TaskPriority, TaskStatus } from '@/lib/api';
import { today } from '@/lib/time';

export const STATUSES: { value: TaskStatus; label: string }[] = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'todo', label: 'Todo' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'in-review', label: 'In Review' },
  { value: 'done', label: 'Done' },
  { value: 'blocked', label: 'Blocked' },
];

export const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export const statusLabel = (status: TaskStatus) => STATUSES.find((s) => s.value === status)!.label;
export const priorityLabel = (priority: TaskPriority) => PRIORITIES.find((p) => p.value === priority)!.label;

export type TaskFilter = { search: string; priority: TaskPriority | null; status: TaskStatus | null };

export const NO_FILTER: TaskFilter = { search: '', priority: null, status: null };

/** Whether texts have every word typed in a page's own search field, anywhere in them. */
export function wordMatcher(search: string): (texts: string[]) => boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return (texts) => {
    const text = texts.join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  };
}

export function filterTasks(tasks: Task[], { search, priority, status }: TaskFilter): Task[] {
  const matches = wordMatcher(search);
  return tasks.filter((task) => {
    if (priority && task.priority !== priority) return false;
    if (status && task.status !== status) return false;
    return matches([task.id, task.title, task.description, ...task.subtasks.map((s) => s.title), ...task.changelog.flatMap((c) => [c.text, ...c.commits])]);
  });
}

/** A column in board order. Done is the exception: the latest finished comes first. */
export function tasksIn(tasks: Task[], status: TaskStatus): Task[] {
  const column = tasks.filter((task) => task.status === status);
  return status === 'done' ? column.sort((a, b) => (b.completed ?? '').localeCompare(a.completed ?? '')) : column;
}

/** What needs attention first: moving work, then stuck, then waiting, then finished. */
const LIST_ORDER: TaskStatus[] = ['in-progress', 'in-review', 'blocked', 'todo', 'backlog', 'done'];

export const inListOrder = (tasks: Task[]): Task[] => LIST_ORDER.flatMap((status) => tasksIn(tasks, status));

/** The list after a move, as the backend will store it: before `beforeId`, at the end for null, in place for undefined. */
export function moveTask(tasks: Task[], id: string, status: TaskStatus, beforeId?: string | null): Task[] {
  const task = tasks.find((t) => t.id === id);
  if (!task) return tasks;
  const completed = status === 'done' ? task.completed ?? new Date().toISOString() : null;
  const moved = { ...task, status, completed };
  if (beforeId === undefined || beforeId === id) return tasks.map((t) => (t === task ? moved : t));

  const others = tasks.filter((t) => t !== task);
  const at = beforeId === null ? -1 : others.findIndex((t) => t.id === beforeId);
  return at === -1 ? [...others, moved] : [...others.slice(0, at), moved, ...others.slice(at)];
}

export const isOverdue = (task: Task) => !!task.due && task.status !== 'done' && task.due < today();

export const doneSubtasks = (task: Task) => task.subtasks.filter((s) => s.done).length;

/** "you" → "You", "claude-code" → "Claude Code". */
export const actorLabel = (actor: string) => actor.replace(/(^|[-_\s])(\p{L})/gu, (_, gap: string, letter: string) => (gap ? ' ' : '') + letter.toUpperCase());
