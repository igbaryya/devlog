import { listTasksSchema } from '../schemas/tasks';
import type { Store } from '../storage/store';
import { daysAgo, localDate } from '../utils/dates';
import { getEntryForAgent, latestEntry, type AgentJournalEntry, type JournalEntry } from './journal';
import { recentlyDone } from './overview';
import { getProject, type Project } from './projects';
import { listTasks, type TaskView } from './tasks';

const DONE_WINDOW_DAYS = 7;

/** What an agent reads before it writes: the day's entry, where the last day left off, and the tasks. */
export interface AgentContext {
  today: string;
  project: Project;
  journal: AgentJournalEntry | null;
  previousEntry: JournalEntry | null;
  openTasks: TaskView[];
  recentlyDone: TaskView[];
}

export async function getContext(store: Store, slug: string): Promise<AgentContext> {
  const today = localDate();
  const [project, journal, previousEntry, tasks] = await Promise.all([
    getProject(store, slug),
    getEntryForAgent(store, slug, today),
    latestEntry(store, slug, today),
    listTasks(store, slug, listTasksSchema.parse({})),
  ]);
  return {
    today,
    project,
    journal,
    previousEntry,
    openTasks: tasks.filter((task) => task.status !== 'done'),
    recentlyDone: recentlyDone(tasks, daysAgo(DONE_WINDOW_DAYS).toISOString()),
  };
}
