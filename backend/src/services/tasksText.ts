import { TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from '../schemas/tasks';
import { dumpYaml, normalizeText, parseDocument, parseYaml, renderDocument, type Metadata } from '../storage/frontmatter';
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

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  created: string;
  updated: string | null;
  due: string | null;
  completed: string | null;
  subtasks: Subtask[];
  /** The number the next subtask gets; it only grows, so a deleted subtask's ID is never handed out again. */
  nextSubtask: number;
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

export const subtaskId = (taskId: string, number: number) => `${taskId}_s${number}`;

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
  const { id, title, status, priority, created, updated, due, completed, next_subtask, ...extra } = data;
  const taskId = String(id);
  const { description, items } = splitBody(body);
  const numbered = items.flatMap((item) => item.id ?? []);
  let nextSubtask = nextAfter(next_subtask, numbered);
  // A subtask typed into the file by hand has no ID yet.
  const subtasks = items.map((item) => ({ ...item, id: item.id ?? subtaskId(taskId, nextSubtask++) }));

  return {
    id: taskId,
    title: String(title ?? taskId),
    description,
    status: oneOf(TASK_STATUSES, status ?? 'todo', `${taskId} has the status`, file),
    priority: oneOf(TASK_PRIORITIES, priority ?? 'medium', `${taskId} has the priority`, file),
    created: String(created ?? ''),
    updated: updated ? String(updated) : null,
    due: due ? String(due) : null,
    completed: completed ? String(completed) : null,
    subtasks,
    nextSubtask,
    extra,
  };
}

function oneOf<T extends string>(allowed: readonly T[], value: unknown, what: string, file: string): T {
  if (allowed.includes(value as T)) return value as T;
  throw unreadable(file, `${what} "${value}", which is not one of ${allowed.join(', ')}`);
}

type Item = { id: string | null; title: string; done: boolean };

/** The description, and the checklist under the last "Subtasks" heading. */
function splitBody(body: string): { description: string; items: Item[] } {
  const lines = body.split('\n');
  const heading = lines.findLastIndex((line) => SUBTASKS_HEADING.test(line));
  const after = heading === -1 ? [] : lines.slice(heading + 1).filter((line) => line.trim());
  const isChecklist = heading !== -1 && after.every((line) => SUBTASK.test(line));

  const description = (isChecklist ? lines.slice(0, heading) : lines)
    .join('\n')
    .replace(/^# .*(?:\n+|$)/, '')
    .replace(/^## Description *(?:\n+|$)/, '')
    .trim();
  return { description, items: isChecklist ? after.map(toItem) : [] };
}

function toItem(line: string): Item {
  const [, mark, id, title] = line.match(SUBTASK)!;
  return { id: id ?? null, title: title.trim(), done: mark !== ' ' };
}

export function renderTasks(project: string, { next, tasks }: TaskFile): string {
  return [renderDocument({ project, next }, '# Tasks'), ...tasks.map(renderTask)].join('\n');
}

function renderTask(task: Task): string {
  const { id, title, status, priority, created, updated, due, completed, nextSubtask, description, extra } = task;
  const metadata = { id, title, status, priority, created, updated, due, completed, next_subtask: nextSubtask > 1 ? nextSubtask : null, ...extra };
  const body = [`# ${title}`, description && `## Description\n\n${escapeMetadata(description)}`, renderSubtasks(task)].filter(Boolean).join('\n\n');
  return `---\n${dumpYaml(metadata)}\n---\n\n${body}\n`;
}

/** A blank line keeps `---` above a `key: value` line a horizontal rule, instead of the start of a task. */
const escapeMetadata = (text: string) => text.replace(LOOKS_LIKE_METADATA, '---\n\n');

/** Written even when empty if the description has a heading by that name, so the description keeps its own. */
function renderSubtasks({ subtasks, description }: Task): string {
  if (!subtasks.length && !description.split('\n').some((line) => SUBTASKS_HEADING.test(line))) return '';
  const items = subtasks.map((s) => `- [${s.done ? 'x' : ' '}] ${s.id} - ${s.title}`);
  return ['## Subtasks', items.join('\n')].join('\n\n').trim();
}
