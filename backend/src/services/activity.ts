import type { Store } from '../storage/store';
import { BUG_HISTORY, MILESTONE_HISTORY, readHistory, TASK_HISTORY, type HistoryEvent } from './history';
import { readEntries, type JournalEntry } from './journal';
import { listMilestones } from './milestones';

const SHOWN = 12;

/** Something that was done in the project: a change to a task, a bug, a milestone or a release, or writing in the journal. */
export interface Activity {
  at: string;
  actor: string;
  text: string;
  /** What it was about: a task, a bug, a release with the milestone it is in, a milestone, or the journal entry of a day. */
  taskId: string | null;
  bugId: string | null;
  /** Null for a release that was deleted since. */
  milestoneId: string | null;
  releaseId: string | null;
  date: string | null;
}

const NOTHING = { taskId: null, bugId: null, milestoneId: null, releaseId: null, date: null };

/** The latest of what happened, newest first. */
export async function getActivity(store: Store, slug: string): Promise<Activity[]> {
  const [entries, tasks, bugs, milestoneEvents, milestones] = await Promise.all([
    readEntries(store, slug),
    readHistory(store, TASK_HISTORY, slug),
    readHistory(store, BUG_HISTORY, slug),
    readHistory(store, MILESTONE_HISTORY, slug),
    listMilestones(store, slug),
  ]);
  const milestoneOf = new Map(milestones.flatMap((milestone) => milestone.releases.map((release) => [release.id, milestone.id])));
  return [
    ...tasks.slice(0, SHOWN).map(taskActivity),
    ...bugs.slice(0, SHOWN).map(bugActivity),
    ...milestoneEvents.slice(0, SHOWN).map((event) => milestoneActivity(event, milestoneOf)),
    ...entries.flatMap(journalActivity),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, SHOWN);
}

const taskActivity = ({ id, ...event }: HistoryEvent): Activity => ({ ...event, ...NOTHING, taskId: id });

const bugActivity = ({ id, ...event }: HistoryEvent): Activity => ({ ...event, ...NOTHING, bugId: id });

/** `milestoneOf` finds the milestone a release is in. */
function milestoneActivity({ id, ...event }: HistoryEvent, milestoneOf: Map<string, string>): Activity {
  if (!id.startsWith('rel_')) return { ...event, ...NOTHING, milestoneId: id };
  return { ...event, ...NOTHING, milestoneId: milestoneOf.get(id) ?? null, releaseId: id };
}

function journalActivity({ date, updated, updatedBy }: JournalEntry): Activity[] {
  return updated ? [{ at: updated, actor: updatedBy ?? '', text: 'Wrote in the journal', ...NOTHING, date }] : [];
}
