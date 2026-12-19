import type { ChangelogEntry, ChangelogInput, Task } from '@/lib/api';
import { actorLabel, wordMatcher } from '@/lib/tasks';
import { formatShortDay } from '@/lib/time';

/** What changes the changelog of a task or a bug, `ownerId` being its ID. Each answers whether it worked. */
export type ChangeActions = {
  addChange: (ownerId: string, input: ChangelogInput) => Promise<boolean>;
  updateChange: (ownerId: string, id: string, input: ChangelogInput) => Promise<boolean>;
  removeChange: (ownerId: string, id: string) => Promise<boolean>;
};

/** A task with some of its changes, the latest first. */
export type TaskChanges = { task: Task; entries: ChangelogEntry[] };
/** Null for the changes that have no date. */
export type DayChanges = { date: string | null; changes: TaskChanges[] };

/** Newest first. A change without a date comes last. */
const byDateDown = (a: string | null, b: string | null) => (b ?? '').localeCompare(a ?? '');

/** By day, and within a day the one written last. */
export const latestFirst = (entries: ChangelogEntry[]) => [...entries].reverse().sort((a, b) => byDateDown(a.date, b.date));

/** "Dec 14, Claude Code" */
export const datedByline = ({ date, by }: ChangelogEntry) => [date && formatShortDay(date), actorLabel(by)].filter(Boolean).join(', ');

/** The changes that have these words in their text, commits or task, under their tasks. The task changed last comes first. */
export function findChanges(tasks: Task[], search: string): TaskChanges[] {
  const matches = wordMatcher(search);
  return tasks
    .map((task) => ({ task, entries: latestFirst(task.changelog.filter((entry) => matches([task.id, task.title, entry.text, ...entry.commits]))) }))
    .filter(({ entries }) => entries.length > 0)
    .sort((a, b) => byDateDown(a.entries[0].date, b.entries[0].date));
}

/** The same changes by day. A task that changed on several days is under each of them. */
export function byDay(changes: TaskChanges[]): DayChanges[] {
  const dates = [...new Set(changes.flatMap(({ entries }) => entries.map((entry) => entry.date)))].sort(byDateDown);
  return dates.map((date) => ({
    date,
    changes: changes.map(({ task, entries }) => ({ task, entries: entries.filter((entry) => entry.date === date) })).filter(({ entries }) => entries.length > 0),
  }));
}

export const countChanges = (changes: TaskChanges[]) => changes.reduce((sum, { entries }) => sum + entries.length, 0);
