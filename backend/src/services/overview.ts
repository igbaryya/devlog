import { TASK_STATUSES, type TaskStatus } from '../schemas/tasks';
import type { Store } from '../storage/store';
import { startOfDay } from '../utils/dates';
import { recentCheckIns, type CheckIn } from './checkIns';
import { readEntries, type JournalEntry } from './journal';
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

export const recentlyDone = (tasks: TaskView[], since = ''): TaskView[] =>
  tasks
    .filter((task) => task.status === 'done' && (task.completed ?? '') >= since)
    .sort((a, b) => (b.completed ?? '').localeCompare(a.completed ?? ''));
