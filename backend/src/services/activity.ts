import type { Store } from '../storage/store';
import { BUG_HISTORY, readHistory, TASK_HISTORY, type HistoryEvent } from './history';
import { readEntries, type JournalEntry } from './journal';

const SHOWN = 12;

/** Something that was done in the project: a change to a task or a bug, or writing in the journal. */
export interface Activity {
  at: string;
  actor: string;
  text: string;
  /** What it was about: a task, a bug, or the journal entry of a day. */
  taskId: string | null;
  bugId: string | null;
  date: string | null;
}

/** The latest of what happened, newest first. */
export async function getActivity(store: Store, slug: string): Promise<Activity[]> {
  const [entries, tasks, bugs] = await Promise.all([readEntries(store, slug), readHistory(store, TASK_HISTORY, slug), readHistory(store, BUG_HISTORY, slug)]);
  return [...tasks.slice(0, SHOWN).map(taskActivity), ...bugs.slice(0, SHOWN).map(bugActivity), ...entries.flatMap(journalActivity)]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, SHOWN);
}

const taskActivity = ({ id, ...event }: HistoryEvent): Activity => ({ ...event, taskId: id, bugId: null, date: null });

const bugActivity = ({ id, ...event }: HistoryEvent): Activity => ({ ...event, taskId: null, bugId: id, date: null });

function journalActivity({ date, updated, updatedBy }: JournalEntry): Activity[] {
  return updated ? [{ at: updated, actor: updatedBy ?? '', text: 'Wrote in the journal', taskId: null, bugId: null, date }] : [];
}
