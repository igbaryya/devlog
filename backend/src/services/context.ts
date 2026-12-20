import { listTasksSchema } from '../schemas/tasks';
import type { Store } from '../storage/store';
import { isOpenBug, listBugs, toBugSummary, type BugSummary } from './bugs';
import { daysAgo, localDate } from '../utils/dates';
import { getCheckIn, type CheckIn } from './checkIns';
import { daysWantingSummary, getEntryForAgent, latestEntry, type AgentJournalEntry, type JournalEntry } from './journal';
import { isReached, listMilestones, toMilestoneSummary, type MilestoneSummary } from './milestones';
import { recentlyDone } from './overview';
import { getProject, type Project } from './projects';
import { listTasks, toSummary, type TaskSummary } from './tasks';

const DONE_WINDOW_DAYS = 7;

/** What an agent reads before it writes: the day's entry, where the last day left off, and the tasks. */
export interface AgentContext {
  today: string;
  project: Project;
  journal: AgentJournalEntry | null;
  previousEntry: JournalEntry | null;
  /** Days the developer flagged as too long, which have no summary yet or one from before the text changed. */
  summariesWanted: string[];
  /** The developer's own plan for today and, by the evening, how it went. Theirs alone: agents read it, never write it. */
  checkIn: CheckIn | null;
  openTasks: TaskSummary[];
  recentlyDone: TaskSummary[];
  /** Reported, being fixed, or fixed and waiting for the developer's check. */
  openBugs: BugSummary[];
  /** Where the work is going: the milestones whose goal isn't reached, each with its releases. */
  milestones: MilestoneSummary[];
}

export async function getContext(store: Store, slug: string): Promise<AgentContext> {
  const today = localDate();
  const [project, journal, previousEntry, summariesWanted, checkIn, tasks, bugs, milestones] = await Promise.all([
    getProject(store, slug),
    getEntryForAgent(store, slug, today),
    latestEntry(store, slug, today),
    daysWantingSummary(store, slug),
    getCheckIn(store, slug, today),
    listTasks(store, slug, listTasksSchema.parse({})),
    listBugs(store, slug),
    listMilestones(store, slug),
  ]);
  return {
    today,
    project,
    journal,
    previousEntry,
    summariesWanted,
    checkIn,
    openTasks: tasks.filter((task) => task.status !== 'done').map(toSummary),
    recentlyDone: recentlyDone(tasks, daysAgo(DONE_WINDOW_DAYS).toISOString()).map(toSummary),
    openBugs: bugs.filter(isOpenBug).map(toBugSummary),
    milestones: milestones.filter((milestone) => !isReached(milestone)).map(toMilestoneSummary),
  };
}
