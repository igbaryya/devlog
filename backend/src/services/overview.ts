import { TASK_STATUSES, type TaskStatus } from '../schemas/tasks';
import type { Store } from '../storage/store';
import { readEntries, type JournalEntry } from './journal';
import { currentMemory, type Memory } from './memories';
import { getProject, type Project } from './projects';
import { listTasks, type TaskView } from './tasks';

/** Started or stuck: what the developer would answer to "what are you on?" */
const ACTIVE: TaskStatus[] = ['in-progress', 'in-review', 'blocked'];
const RECENTLY_DONE = 6;

export interface Overview {
  project: Project;
  latestEntry: JournalEntry | null;
  /** Only at the times there is one: see memories.ts. */
  memory: Memory | null;
  active: TaskView[];
  recentlyDone: TaskView[];
  counts: Record<TaskStatus, number>;
}

export async function getOverview(store: Store, slug: string, now = new Date()): Promise<Overview> {
  const [project, entries, tasks] = await Promise.all([
    getProject(store, slug),
    readEntries(store, slug),
    listTasks(store, slug),
  ]);

  return {
    project,
    latestEntry: entries[0] ?? null,
    memory: currentMemory(entries, now),
    active: tasks.filter((task) => ACTIVE.includes(task.status)).sort((a, b) => ACTIVE.indexOf(a.status) - ACTIVE.indexOf(b.status)),
    recentlyDone: recentlyDone(tasks).slice(0, RECENTLY_DONE),
    counts: Object.fromEntries(TASK_STATUSES.map((status) => [status, tasks.filter((t) => t.status === status).length])) as Overview['counts'],
  };
}

export const recentlyDone = (tasks: TaskView[], since = ''): TaskView[] =>
  tasks
    .filter((task) => task.status === 'done' && (task.completed ?? '') >= since)
    .sort((a, b) => (b.completed ?? '').localeCompare(a.completed ?? ''));
