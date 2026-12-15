import { DEFAULT_GROUP, TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from '../schemas/tasks';
import { dumpYaml, normalizeText, parseDocument, parseYaml, renderDocument, type Metadata } from '../storage/frontmatter';
import { DEVELOPER } from '../utils/actor';
import { unreadable } from '../utils/errors';

/**
 * tasks.md as text: a header with the next task number, then every task as its own frontmatter block and Markdown body.
 * The order of tasks in the file is their order on the board. Pure functions only.
 */

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

/** Something that was changed for a task, and where to find it in the code. */
export interface ChangelogEntry {
  id: string;
  /** The day of the change. Null for one typed into the file by hand. */
  date: string | null;
  /** Who wrote it last: the developer, or the name of an agent. */
  by: string;
  text: string;
  /** Each as a1b2c3d, repo@a1b2c3d or owner/repo@a1b2c3d. */
  commits: string[];
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** Tasks with the same one are listed together. */
  group: string;
  created: string;
  updated: string | null;
  due: string | null;
  completed: string | null;
  subtasks: Subtask[];
  /** The number the next subtask gets; it only grows, so a deleted subtask's ID is never handed out again. */
  nextSubtask: number;
  /** Oldest first. */
  changelog: ChangelogEntry[];
  /** The number the next changelog entry gets; it only grows as well. */
  nextChange: number;
  /** Frontmatter fields DevLog doesn't know, kept as they are. */
  extra: Metadata;
}

export interface TaskFile {
  /** The number the next task gets; it only grows, so a deleted task's ID is never handed out again. */
  next: number;
  tasks: Task[];
}

/** A frontmatter block that has an `id` line. A horizontal rule in a description doesn't match. */
const TASK_BLOCK = /^---\n((?:[A-Za-z_]+:.*\n|[ \t]+.*\n|- .*\n)*?id: \S+-\d+ *\n(?:[A-Za-z_]+:.*\n|[ \t]+.*\n|- .*\n)*?)---(?:\n|$)/gm;
const LOOKS_LIKE_METADATA = /^---\n(?=[A-Za-z_]+:)/gm;
const SUBTASKS_HEADING = /^## Subtasks *$/;
const SUBTASK = /^- \[([ xX])\] (?:(\S+_s\d+) - )?(.+)$/;
const CHANGELOG_HEADING = /^## Changelog *$/;
/** ID, day, who, commits, then the text, which may have a | of its own. A line typed by hand is only text. */
const CHANGE = /^- (?:(\S+_c\d+) \| (\S+) \| ([^|]+) \| ([^|]+) \| )?(.+)$/;
/** Stands where an entry has no day or no commits. */
const NONE = '-';

export const subtaskId = (taskId: string, number: number) => `${taskId}_s${number}`;
export const changelogEntryId = (taskId: string, number: number) => `${taskId}_c${number}`;

const trailingNumber = (id: string) => Number(id.match(/(\d+)$/)?.[1] ?? 0);

const nextAfter = (stored: unknown, ids: string[]) => Math.max(Number(stored) || 1, ...ids.map((id) => trailingNumber(id) + 1));

export function parseTasks(text: string, file: string): TaskFile {
  const source = normalizeText(text);
  const blocks = [...source.matchAll(TASK_BLOCK)];
  const header = parseDocument(source.slice(0, blocks[0]?.index ?? source.length), file);

  const tasks = blocks.map((block, i) => {
    const body = source.slice(block.index + block[0].length, blocks[i + 1]?.index ?? source.length);
    return toTask(parseYaml(block[1], file), body.trim(), file);
  });
  return { next: nextAfter(header.data.next, tasks.map((task) => task.id)), tasks };
}

function toTask(data: Metadata, body: string, file: string): Task {
  const { id, title, status, priority, group, created, updated, due, completed, next_subtask, next_change, ...extra } = data;
  const taskId = String(id);
  const { description, items, changes } = splitBody(body);
  const subtasks = withIds(items, next_subtask, (number) => subtaskId(taskId, number));
  const changelog = withIds(changes, next_change, (number) => changelogEntryId(taskId, number));

  return {
    id: taskId,
    title: String(title ?? taskId),
    description,
    status: oneOf(TASK_STATUSES, status ?? 'todo', `${taskId} has the status`, file),
    priority: oneOf(TASK_PRIORITIES, priority ?? 'medium', `${taskId} has the priority`, file),
    group: String(group ?? DEFAULT_GROUP),
    created: String(created ?? ''),
    updated: updated ? String(updated) : null,
    due: due ? String(due) : null,
    completed: completed ? String(completed) : null,
    subtasks: subtasks.items,
    nextSubtask: subtasks.next,
    changelog: changelog.items,
    nextChange: changelog.next,
    extra,
  };
}

/** A line typed into the file by hand has no ID yet: it gets the next free one. */
function withIds<T extends { id: string | null }>(items: T[], stored: unknown, toId: (number: number) => string) {
  let next = nextAfter(stored, items.flatMap((item) => item.id ?? []));
  const numbered = items.map((item) => ({ ...item, id: item.id ?? toId(next++) }));
  return { items: numbered, next };
}

function oneOf<T extends string>(allowed: readonly T[], value: unknown, what: string, file: string): T {
  if (allowed.includes(value as T)) return value as T;
  throw unreadable(file, `${what} "${value}", which is not one of ${allowed.join(', ')}`);
}

type Item = { id: string | null; title: string; done: boolean };
type Change = Omit<ChangelogEntry, 'id'> & { id: string | null };

/** The description, and the two lists DevLog keeps after it. */
function splitBody(body: string): { description: string; items: Item[]; changes: Change[] } {
  const log = takeList(body.split('\n'), CHANGELOG_HEADING, CHANGE);
  const checklist = takeList(log.before, SUBTASKS_HEADING, SUBTASK);

  const description = checklist.before
    .join('\n')
    .replace(/^# .*(?:\n+|$)/, '')
    .replace(/^## Description *(?:\n+|$)/, '')
    .trim();
  return { description, items: checklist.list.map(toItem), changes: log.list.map(toChange) };
}

/** The list that ends a text, under the last heading by its name. With anything else under it, it is part of what was written before. */
function takeList(lines: string[], heading: RegExp, item: RegExp): { before: string[]; list: string[] } {
  const at = lines.findLastIndex((line) => heading.test(line));
  const list = at === -1 ? [] : lines.slice(at + 1).filter((line) => line.trim());
  const isList = at !== -1 && list.every((line) => item.test(line));
  return isList ? { before: lines.slice(0, at), list } : { before: lines, list: [] };
}

function toItem(line: string): Item {
  const [, mark, id, title] = line.match(SUBTASK)!;
  return { id: id ?? null, title: title.trim(), done: mark !== ' ' };
}

function toChange(line: string): Change {
  const [, id, date = NONE, by = DEVELOPER, commits = NONE, text] = line.match(CHANGE)!;
  return { id: id ?? null, date: date === NONE ? null : date, by: by.trim(), text: text.trim(), commits: commits.trim() === NONE ? [] : commits.split(',').map((commit) => commit.trim()) };
}

export function renderTasks(project: string, { next, tasks }: TaskFile): string {
  return [renderDocument({ project, next }, '# Tasks'), ...tasks.map(renderTask)].join('\n');
}

function renderTask(task: Task): string {
  const { id, title, status, priority, group, created, updated, due, completed, nextSubtask, nextChange, description, extra } = task;
  const metadata = { id, title, status, priority, group: group === DEFAULT_GROUP ? null : group, created, updated, due, completed, next_subtask: countOf(nextSubtask), next_change: countOf(nextChange), ...extra };
  const body = [`# ${title}`, description && `## Description\n\n${escapeMetadata(description)}`, renderSubtasks(task), renderChangelog(task)].filter(Boolean).join('\n\n');
  return `---\n${dumpYaml(metadata)}\n---\n\n${body}\n`;
}

/** Left out of the file until there is something to count. */
const countOf = (next: number) => (next > 1 ? next : null);

/** A blank line keeps `---` above a `key: value` line a horizontal rule, instead of the start of a task. */
const escapeMetadata = (text: string) => text.replace(LOOKS_LIKE_METADATA, '---\n\n');

const renderSubtasks = ({ subtasks, description }: Task) =>
  renderList('## Subtasks', subtasks.map((s) => `- [${s.done ? 'x' : ' '}] ${s.id} - ${s.title}`), SUBTASKS_HEADING, description);

const renderChangelog = ({ changelog, description }: Task) =>
  renderList('## Changelog', changelog.map((c) => `- ${[c.id, c.date ?? NONE, c.by, c.commits.join(', ') || NONE, c.text].join(' | ')}`), CHANGELOG_HEADING, description);

/** Written even when empty if the description has a heading by that name, so the description keeps its own. */
function renderList(title: string, lines: string[], heading: RegExp, description: string): string {
  if (!lines.length && !description.split('\n').some((line) => heading.test(line))) return '';
  return [title, lines.join('\n')].join('\n\n').trim();
}
