import { historyFile } from '../storage/paths';
import type { Store } from '../storage/store';
import type { Actor } from '../utils/actor';

/** tasks/history.md: one line per change, oldest first, appended to and never rewritten. */

export interface TaskEvent {
  at: string;
  taskId: string;
  actor: string;
  text: string;
}

const HEADER = '# Task history\n\n';
const LINE = /^- (\S+) \| (\S+) \| ([^|]+) \| (.+)$/;

export async function recordHistory(store: Store, slug: string, actor: Actor, taskId: string, changes: string[]) {
  if (!changes.length) return;
  const at = new Date().toISOString();
  const lines = changes.map((text) => `- ${at} | ${taskId} | ${actor.name} | ${text.replace(/\s+/g, ' ')}\n`).join('');
  const isNew = (await store.read(historyFile(slug))) === null;
  await store.append(historyFile(slug), isNew ? HEADER + lines : lines);
}

/** Newest first. */
export async function readHistory(store: Store, slug: string): Promise<TaskEvent[]> {
  const text = (await store.read(historyFile(slug))) ?? '';
  return text
    .split('\n')
    .flatMap((line) => {
      const match = line.match(LINE);
      return match ? [{ at: match[1], taskId: match[2], actor: match[3].trim(), text: match[4] }] : [];
    })
    .reverse();
}
