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

/** The group of every task that wasn't put in one. */
export const DEFAULT_GROUP = 'Untitled';
export const GROUP_MAX_LENGTH = 60;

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
    return matches([task.id, task.title, task.group, task.description, ...task.subtasks.map((s) => s.title), ...task.changelog.flatMap((c) => [c.text, ...c.commits])]);
  });
}

/** A column in board order. Done is the exception: the latest finished comes first. */
export function tasksIn(tasks: Task[], status: TaskStatus): Task[] {
  const column = tasks.filter((task) => task.status === status);
  return status === 'done' ? column.sort((a, b) => (b.completed ?? '').localeCompare(a.completed ?? '')) : column;
}

/** What needs attention first: moving work, then stuck, then waiting, then finished. */
const LIST_ORDER: TaskStatus[] = ['in-progress', 'in-review', 'blocked', 'todo', 'backlog', 'done'];

const inListOrder = (tasks: Task[]): Task[] => LIST_ORDER.flatMap((status) => tasksIn(tasks, status));

export type SortColumn = 'id' | 'title' | 'priority' | 'status' | 'due';
export type TaskSort = { column: SortColumn; descending: boolean };

/** What a column sorts by: low to urgent, and a status as the board has them. Null when the task has nothing there. */
const SORT_VALUE: Record<SortColumn, (task: Task) => string | null> = {
  id: (task) => task.id,
  title: (task) => task.title,
  priority: (task) => String(PRIORITIES.length - PRIORITIES.findIndex((p) => p.value === task.priority)),
  status: (task) => String(STATUSES.findIndex((s) => s.value === task.status)),
  due: (task) => task.due,
};

/** Numbers inside a text count as numbers, so 9 comes before 10. */
const { compare } = new Intl.Collator(undefined, { numeric: true });

/** The list sorted by a column, or in its own order without one. That order also decides between equal values, and a task with
 * nothing in the column is last either way. */
export function sortTasks(tasks: Task[], sort: TaskSort | null): Task[] {
  const listed = inListOrder(tasks);
  if (!sort) return listed;
  const valueOf = SORT_VALUE[sort.column];
  const direction = sort.descending ? -1 : 1;
  return listed.sort((a, b) => {
    const [first, second] = [valueOf(a), valueOf(b)];
    if (first === null || second === null) return Number(first === null) - Number(second === null);
    return direction * compare(first, second);
  });
}

/** Every group there is, by name. Tasks in none come last, and there is always a place for them. */
export function groupNames(tasks: Task[]): string[] {
  const named = new Set(tasks.map((task) => task.group).filter((group) => group !== DEFAULT_GROUP));
  return [...[...named].sort(compare), DEFAULT_GROUP];
}

export type TaskGroup = { group: string; tasks: Task[] };

/** Tasks under their groups, in the order they came. Without any tasks there is still one group to add to. */
export function groupTasks(tasks: Task[]): TaskGroup[] {
  const groups = groupNames(tasks).map((group) => ({ group, tasks: tasks.filter((task) => task.group === group) }));
  return tasks.length ? groups.filter((group) => group.tasks.length) : groups;
}

/** How many of the tasks have each status. */
export const statusCounts = (tasks: Task[]) =>
  Object.fromEntries(STATUSES.map(({ value }) => [value, tasks.filter((task) => task.status === value).length])) as Record<TaskStatus, number>;

export type Progress = { total: number; done: number; moving: number; left: number; summary: string };

/** How far the work is: done, under way (in progress or in review), what is left, and that in words. */
export function progressOf(counts: Record<TaskStatus, number>): Progress {
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const moving = counts['in-progress'] + counts['in-review'];
  const summary = [`${counts.done} of ${total} done`, moving && `${moving} under way`, counts.blocked && `${counts.blocked} blocked`].filter(Boolean).join(', ');
  return { total, done: counts.done, moving, left: total - counts.done, summary };
}

/** A part of the whole in percent, 0 when there is no whole. */
export const percent = (part: number, total: number) => (total ? (part / total) * 100 : 0);

/** After a press on a column's header: ascending, then descending, then the list's own order again. */
export function nextSort(sort: TaskSort | null, column: SortColumn): TaskSort | null {
  if (sort?.column !== column) return { column, descending: false };
  return sort.descending ? null : { column, descending: true };
}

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
