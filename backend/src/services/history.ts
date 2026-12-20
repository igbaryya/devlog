import { bugHistoryFile, historyFile, milestoneHistoryFile } from '../storage/paths';
import type { Store } from '../storage/store';
import type { Actor } from '../utils/actor';

/** What happened to tasks, to bugs or to milestones and their releases: one line per change, oldest first, appended to and never rewritten. */

export type HistoryLog = { file: (slug: string) => string; title: string };

export const TASK_HISTORY: HistoryLog = { file: historyFile, title: 'Task history' };
export const BUG_HISTORY: HistoryLog = { file: bugHistoryFile, title: 'Bug history' };
export const MILESTONE_HISTORY: HistoryLog = { file: milestoneHistoryFile, title: 'Milestone history' };

/** `id` is the task, bug, milestone or release the change was made to. */
export interface HistoryEvent {
  at: string;
  id: string;
  actor: string;
  text: string;
}

const LINE = /^- (\S+) \| (\S+) \| ([^|]+) \| (.+)$/;

export async function recordHistory(store: Store, log: HistoryLog, slug: string, actor: Actor, id: string, changes: string[]) {
  if (!changes.length) return;
  const at = new Date().toISOString();
  const lines = changes.map((text) => `- ${at} | ${id} | ${actor.name} | ${text.replace(/\s+/g, ' ')}\n`).join('');
  const isNew = (await store.read(log.file(slug))) === null;
  await store.append(log.file(slug), isNew ? `# ${log.title}\n\n${lines}` : lines);
}

/** Newest first. */
export async function readHistory(store: Store, log: HistoryLog, slug: string): Promise<HistoryEvent[]> {
  const text = (await store.read(log.file(slug))) ?? '';
  return text
    .split('\n')
    .flatMap((line) => {
      const match = line.match(LINE);
      return match ? [{ at: match[1], id: match[2], actor: match[3].trim(), text: match[4] }] : [];
    })
    .reverse();
}
