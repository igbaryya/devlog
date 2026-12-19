import { TASK_STATUSES, type TaskStatus } from '../schemas/tasks';
import type { Store } from '../storage/store';
import { startOfDay } from '../utils/dates';
import { listBugs, type BugView } from './bugs';
import { recentCheckIns, type CheckIn } from './checkIns';
import { readEntries, type JournalEntry } from './journal';
import { currentMemory, type Memory } from './memories';
import { getProject, type Project } from './projects';
import type { Question } from './recordsText';
import { listTasks, type TaskView } from './tasks';

/** Started or stuck: what the developer would answer to "what are you on?" */
const ACTIVE: TaskStatus[] = ['in-progress', 'in-review', 'blocked'];
const RECENTLY_DONE = 6;
/** How far back the overview shows how the days felt. */
const FELT_DAYS = 14;

/** Something only the developer can do: answer what an agent asked, review a task, or check that a fix works. */
export interface Need {
  kind: 'question' | 'review' | 'fix';
  /** Whether it is on a task or a bug, with its ID and title. */
  on: 'task' | 'bug';
  id: string;
  title: string;
  /** The question, for one. */
  question: Pick<Question, 'id' | 'text'> | null;
}

export interface Overview {
  project: Project;
  latestEntry: JournalEntry | null;
  /** Only at the times there is one: see memories.ts. */
  memory: Memory | null;
  /** The developer's own word on today: their plan, then how it went. Null until they write it. */
  checkIn: CheckIn | null;
  /** The questions that wait for an answer, then the tasks in review and the fixes to check. */
  needsYou: Need[];
  /** Finished today, to look back on in the evening. */
  doneToday: TaskView[];
  /** How satisfied the developer was each day of the last two weeks, oldest first and ending today; null where they didn't say. */
  lastDays: { date: string; satisfaction: number | null }[];
  active: TaskView[];
  recentlyDone: TaskView[];
  counts: Record<TaskStatus, number>;
}

export async function getOverview(store: Store, slug: string, now = new Date()): Promise<Overview> {
  const [project, entries, tasks, bugs, days] = await Promise.all([
    getProject(store, slug),
    readEntries(store, slug),
    listTasks(store, slug),
    listBugs(store, slug),
    recentCheckIns(store, slug, FELT_DAYS, now),
  ]);

  return {
    project,
    latestEntry: entries[0] ?? null,
    memory: currentMemory(entries, now),
    checkIn: days.at(-1)!.checkIn,
    needsYou: needsYou(tasks, bugs),
    doneToday: recentlyDone(tasks, startOfDay(now).toISOString()),
    lastDays: days.map(({ date, checkIn }) => ({ date, satisfaction: checkIn?.satisfaction ?? null })),
    active: tasks.filter((task) => ACTIVE.includes(task.status)).sort((a, b) => ACTIVE.indexOf(a.status) - ACTIVE.indexOf(b.status)),
    recentlyDone: recentlyDone(tasks).slice(0, RECENTLY_DONE),
    counts: Object.fromEntries(TASK_STATUSES.map((status) => [status, tasks.filter((t) => t.status === status).length])) as Overview['counts'],
  };
}

/** Tasks in board order and bugs as reported, each question in the order asked. */
const needsYou = (tasks: TaskView[], bugs: BugView[]): Need[] => [
  ...tasks.flatMap(waitingOn('task')),
  ...bugs.flatMap(waitingOn('bug')),
  ...tasks.filter((task) => task.status === 'in-review').map(toCheck('review', 'task')),
  ...bugs.filter((bug) => bug.status === 'fixed').map(toCheck('fix', 'bug')),
];

type Asking = { id: string; title: string; questions: Question[] };

const waitingOn = (on: Need['on']) => ({ id, title, questions }: Asking): Need[] =>
  questions.filter((question) => !question.answer).map((question) => ({ kind: 'question', on, id, title, question: { id: question.id, text: question.text } }));

const toCheck = (kind: Need['kind'], on: Need['on']) => ({ id, title }: Asking): Need => ({ kind, on, id, title, question: null });

export const recentlyDone = (tasks: TaskView[], since = ''): TaskView[] =>
  tasks
    .filter((task) => task.status === 'done' && (task.completed ?? '') >= since)
    .sort((a, b) => (b.completed ?? '').localeCompare(a.completed ?? ''));
