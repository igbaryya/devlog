import { DEFAULT_GROUP, TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from '../schemas/tasks';
import type { Metadata } from '../storage/frontmatter';
import {
  countOf, descriptionOf, nextAfter, oneOf, parseBlocks, renderChangelog, renderFile, renderList, renderQuestions, renderRecord, takeChangelog, takeList, takeQuestions, withIds,
  type ChangelogEntry, type Question,
} from './recordsText';

/**
 * tasks.md as text, in the format recordsText describes. The order of tasks in the file is their order on the board, and a task's
 * body has its questions, then its subtasks, then the changelog. Pure functions only.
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
  /** Tasks with the same one are listed together. */
  group: string;
  created: string;
  updated: string | null;
  due: string | null;
  completed: string | null;
  /** The release it ships in, when there is one. */
  release: string | null;
  subtasks: Subtask[];
  /** The number the next subtask gets; it only grows, so a deleted subtask's ID is never handed out again. */
  nextSubtask: number;
  /** In the order they were asked. */
  questions: Question[];
  /** The number the next question gets; it only grows as well. */
  nextQuestion: number;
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

const SUBTASKS_HEADING = /^## Subtasks *$/;
const SUBTASK = /^- \[([ xX])\] (?:(\S+_s\d+) - )?(.+)$/;

export const subtaskId = (taskId: string, number: number) => `${taskId}_s${number}`;

export function parseTasks(text: string, file: string): TaskFile {
  const { header, blocks } = parseBlocks(text, file);
  const tasks = blocks.map(({ data, body }) => toTask(data, body, file));
  return { next: nextAfter(header.next, tasks.map((task) => task.id)), tasks };
}

function toTask(data: Metadata, body: string, file: string): Task {
  const { id, title, status, priority, group, release, created, updated, due, completed, next_subtask, next_question, next_change, ...extra } = data;
  const taskId = String(id);
  const log = takeChangelog(body.split('\n'), taskId, next_change);
  const checklist = takeList(log.before, SUBTASKS_HEADING, SUBTASK);
  const subtasks = withIds(checklist.list.map(toItem), next_subtask, (number) => subtaskId(taskId, number));
  const asked = takeQuestions(checklist.before, taskId, next_question);

  return {
    id: taskId,
    title: String(title ?? taskId),
    description: descriptionOf(asked.before),
    status: oneOf(TASK_STATUSES, status ?? 'todo', `${taskId} has the status`, file),
    priority: oneOf(TASK_PRIORITIES, priority ?? 'medium', `${taskId} has the priority`, file),
    group: String(group ?? DEFAULT_GROUP),
    created: String(created ?? ''),
    updated: updated ? String(updated) : null,
    due: due ? String(due) : null,
    completed: completed ? String(completed) : null,
    release: release ? String(release) : null,
    subtasks: subtasks.items,
    nextSubtask: subtasks.next,
    questions: asked.questions,
    nextQuestion: asked.nextQuestion,
    changelog: log.changelog,
    nextChange: log.nextChange,
    extra,
  };
}

function toItem(line: string): Subtask & { id: string | null } {
  const [, mark, id, title] = line.match(SUBTASK)!;
  return { id: id ?? null, title: title.trim(), done: mark !== ' ' };
}

export function renderTasks(project: string, { next, tasks }: TaskFile): string {
  return renderFile({ project, next }, '# Tasks', tasks.map(renderTask));
}

function renderTask(task: Task): string {
  const { id, title, status, priority, group, release, created, updated, due, completed, nextSubtask, nextQuestion, nextChange, extra } = task;
  const metadata = {
    id, title, status, priority, group: group === DEFAULT_GROUP ? null : group, release, created, updated, due, completed,
    next_subtask: countOf(nextSubtask), next_question: countOf(nextQuestion), next_change: countOf(nextChange), ...extra,
  };
  return renderRecord(metadata, task, [renderQuestions(task), renderSubtasks(task), renderChangelog(task)]);
}

const renderSubtasks = ({ subtasks, description }: Task) =>
  renderList('## Subtasks', subtasks.map((s) => `- [${s.done ? 'x' : ' '}] ${s.id} - ${s.title}`), SUBTASKS_HEADING, description);
