import { TASK_STATUSES, type TaskStatus } from '../schemas/tasks';
import type { Store } from '../storage/store';
import { daysAgo, startOfDate, startOfDay } from '../utils/dates';
import { checkInDates, getCheckIn, recentCheckIns, type CheckIn } from './checkIns';
import { entryDates, findEntry, readEntries, type JournalEntry } from './journal';
import { currentMemory, type Memory } from './memories';
import { getProject, type Project } from './projects';
import { listTasks, type TaskView } from './tasks';

/** Started or stuck: what the developer would answer to "what are you on?" */
const ACTIVE: TaskStatus[] = ['in-progress', 'in-review', 'blocked'];
const RECENTLY_DONE = 6;
/** How far back the overview shows how the days felt. */
const FELT_DAYS = 14;

export interface Overview {
  project: Project;
  latestEntry: JournalEntry | null;
  /** Only at the times there is one: see memories.ts. */
  memory: Memory | null;
  /** The developer's own word on today: their plan, then how it went. Null until they write it. */
  checkIn: CheckIn | null;
  /** Finished today, to look back on in the evening. */
  doneToday: TaskView[];
  /** How satisfied the developer was each day of the last two weeks, oldest first and ending today; null where they didn't say. */
  lastDays: { date: string; satisfaction: number | null }[];
  active: TaskView[];
  recentlyDone: TaskView[];
  counts: Record<TaskStatus, number>;
}

export async function getOverview(store: Store, slug: string, now = new Date()): Promise<Overview> {
  const [project, entries, tasks, days] = await Promise.all([
    getProject(store, slug),
    readEntries(store, slug),
    listTasks(store, slug),
    recentCheckIns(store, slug, FELT_DAYS, now),
  ]);

  return {
    project,
    latestEntry: entries[0] ?? null,
    memory: currentMemory(entries, now),
    checkIn: days.at(-1)!.checkIn,
    doneToday: recentlyDone(tasks, startOfDay(now).toISOString()),
    lastDays: days.map(({ date, checkIn }) => ({ date, satisfaction: checkIn?.satisfaction ?? null })),
    active: tasks.filter((task) => ACTIVE.includes(task.status)).sort((a, b) => ACTIVE.indexOf(a.status) - ACTIVE.indexOf(b.status)),
    recentlyDone: recentlyDone(tasks).slice(0, RECENTLY_DONE),
    counts: Object.fromEntries(TASK_STATUSES.map((status) => [status, tasks.filter((t) => t.status === status).length])) as Overview['counts'],
  };
}

/** A day gone by, as the overview shows it when one is picked. */
export interface Day {
  date: string;
  /** The developer's plan for it and how it went. Null when they didn't check in. */
  checkIn: CheckIn | null;
  /** Finished that day, latest first. */
  done: TaskView[];
  entry: JournalEntry | null;
}

export async function getDay(store: Store, slug: string, date: string): Promise<Day> {
  const [checkIn, entry, tasks] = await Promise.all([getCheckIn(store, slug, date), findEntry(store, slug, date), listTasks(store, slug)]);
  return { date, checkIn, entry, done: doneOn(tasks, date) };
}

/** Finished between the day's midnight and the next, on this machine's clock. */
function doneOn(tasks: TaskView[], date: string): TaskView[] {
  const end = daysAgo(-1, startOfDate(date)).toISOString();
  return recentlyDone(tasks, startOfDate(date).toISOString()).filter((task) => task.completed! < end);
}

/** The days there is something to look back on, a journal entry or a check-in, newest first. */
export async function writtenDays(store: Store, slug: string): Promise<string[]> {
  await getProject(store, slug);
  const [entries, checkIns] = await Promise.all([entryDates(store, slug), checkInDates(store, slug)]);
  return [...new Set([...entries, ...checkIns])].sort().reverse();
}

export const recentlyDone = (tasks: TaskView[], since = ''): TaskView[] =>
  tasks
    .filter((task) => task.status === 'done' && (task.completed ?? '') >= since)
    .sort((a, b) => (b.completed ?? '').localeCompare(a.completed ?? ''));
