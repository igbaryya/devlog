import type { Store } from '../storage/store';
import { readHistory, type TaskEvent } from './history';
import { readEntries, type JournalEntry } from './journal';

const SHOWN = 12;

/** Something that was done in the project: a change to a task, or writing in the journal. */
export interface Activity {
  at: string;
  actor: string;
  text: string;
  /** What it was about: a task, or the journal entry of a day. */
  taskId: string | null;
  date: string | null;
}

/** The latest of what happened, newest first. */
export async function getActivity(store: Store, slug: string): Promise<Activity[]> {
  const [entries, history] = await Promise.all([readEntries(store, slug), readHistory(store, slug)]);
  return [...history.slice(0, SHOWN).map(taskActivity), ...entries.flatMap(journalActivity)]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, SHOWN);
}

const taskActivity = (event: TaskEvent): Activity => ({ ...event, date: null });

function journalActivity({ date, updated, updatedBy }: JournalEntry): Activity[] {
  return updated ? [{ at: updated, actor: updatedBy ?? '', text: 'Wrote in the journal', taskId: null, date }] : [];
}
