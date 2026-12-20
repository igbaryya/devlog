import type { AskQuestionInput, CreateChangelogEntryInput, UpdateChangelogEntryInput, UpdateQuestionInput } from '../schemas/records';
import { DEFAULT_GROUP, type CreateTaskInput, type ListTasksInput, type RenameGroupInput, type TaskStatus, type UpdateSubtaskInput, type UpdateTaskInput } from '../schemas/tasks';
import { tasksFile } from '../storage/paths';
import type { Store } from '../storage/store';
import type { Actor } from '../utils/actor';
import { localDate } from '../utils/dates';
import { badRequest, conflict, notFound } from '../utils/errors';
import { readHistory, TASK_HISTORY } from './history';
import { assertReleaseExists } from './milestones';
import { taskPrefix } from './projects';
import {
  addChange, addQuestion, assertFreshText, changeRecords, editChange, editQuestion, mentions, outOfReleases, readRecords, removeChange, removeQuestion, revisionOf, sameTitle, touch, withNote,
  type Change, type RecordFile,
} from './records';
import { parseTasks, renderTasks, subtaskId, type Subtask, type Task, type TaskFile } from './tasksText';

/** A task as the portal and agents see it. `revision` covers the title and description: the parts where an overwrite loses words. */
export type TaskView = Omit<Task, 'nextSubtask' | 'nextQuestion' | 'nextChange' | 'extra'> & { revision: string };
export type TaskEvent = { at: string; taskId: string; actor: string; text: string };
export type TaskDetails = TaskView & { history: TaskEvent[] };
/** A task among others, as agents list them, with its questions. The changelog only grows, so they read it on the task itself. */
export type TaskSummary = Omit<TaskView, 'changelog'>;

const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'Todo',
  'in-progress': 'In Progress',
  'in-review': 'In Review',
  done: 'Done',
  blocked: 'Blocked',
};

function toView(task: Task): TaskView {
  const { nextSubtask: _nextSubtask, nextQuestion: _nextQuestion, nextChange: _nextChange, extra: _extra, ...fields } = task;
  return { ...fields, revision: revisionOf(task) };
}

export const toSummary = ({ changelog: _changelog, ...task }: TaskView): TaskSummary => task;

const TASKS: RecordFile<TaskFile> = { path: tasksFile, parse: parseTasks, render: renderTasks, history: TASK_HISTORY };

const readTasks = (store: Store, slug: string) => readRecords(store, slug, TASKS);

const changeTasks = <T>(store: Store, slug: string, actor: Actor, change: (file: TaskFile) => Change<T>) => changeRecords(store, slug, actor, TASKS, change);

function findTask(file: TaskFile, id: string): Task {
  const task = file.tasks.find((t) => t.id === id);
  if (!task) throw notFound(`Task ${id}`);
  return task;
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export async function listTasks(store: Store, slug: string, filter: ListTasksInput = {}): Promise<TaskView[]> {
  const { tasks } = await readTasks(store, slug);
  return tasks.filter((task) => matches(task, filter)).map(toView);
}

function matches(task: Task, { status, priority, search }: ListTasksInput): boolean {
  if (status && task.status !== status) return false;
  if (priority && task.priority !== priority) return false;
  return mentions(task, search);
}

export async function getTask(store: Store, slug: string, id: string): Promise<TaskDetails> {
  const task = findTask(await readTasks(store, slug), id);
  const history = await readHistory(store, TASK_HISTORY, slug);
  return { ...toView(task), history: history.filter((event) => event.id === id).map(({ id: taskId, ...event }) => ({ ...event, taskId })) };
}

export async function createTask(store: Store, slug: string, input: CreateTaskInput, actor: Actor): Promise<TaskView> {
  const { subtasks, questions, allowDuplicate, ...fields } = input;
  await assertReleaseExists(store, slug, fields.release);
  return changeTasks(store, slug, actor, (file) => {
    if (!allowDuplicate) assertNotDuplicate(file, fields.title);
    const id = `${taskPrefix(slug)}-${String(file.next).padStart(3, '0')}`;
    const now = new Date().toISOString();
    const task: Task = {
      ...fields,
      id,
      group: groupNamed(file.tasks, fields.group),
      created: localDate(),
      updated: now,
      completed: fields.status === 'done' ? now : null,
      subtasks: subtasks.map((title, i) => ({ id: subtaskId(id, i + 1), title, done: false })),
      nextSubtask: subtasks.length + 1,
      questions: [],
      nextQuestion: 1,
      changelog: [],
      nextChange: 1,
      extra: {},
    };
    const asked = questions.flatMap((question) => addQuestion(task, question, actor));
    file.next += 1;
    file.tasks.push(task);
    return { id, events: [`Created “${task.title}” in ${STATUS_LABEL[task.status]}`, ...asked], result: toView(task) };
  });
}

function assertNotDuplicate(file: TaskFile, title: string) {
  const twin = file.tasks.find((task) => sameTitle(task.title, title));
  if (twin) throw conflict(`${twin.id} (${STATUS_LABEL[twin.status]}) has the same title. Update or reopen it, or set allowDuplicate if this really is separate work`);
}

export async function updateTask(store: Store, slug: string, id: string, input: UpdateTaskInput, actor: Actor): Promise<TaskView> {
  const { beforeId, note, revision, ...patch } = input;
  await assertReleaseExists(store, slug, patch.release);
  return changeTasks(store, slug, actor, (file) => {
    const task = findTask(file, id);
    assertFreshText(task, patch, revision, actor, 'get_task');
    if (actor.source === 'mcp' && patch.status === 'done' && task.status !== 'done' && !note) {
      throw badRequest(`Say in note what confirmed that ${id} is finished. If it isn't confirmed yet, use in-review or in-progress`);
    }

    if (patch.group) patch.group = groupNamed(file.tasks, patch.group);
    const events = describeChanges(task, patch);
    if (patch.status && patch.status !== task.status) task.completed = patch.status === 'done' ? new Date().toISOString() : null;
    Object.assign(task, patch);
    if (events.length) touch(task);
    if (beforeId !== undefined) placeBefore(file, task, beforeId);
    return { id, events: withNote(events, note), result: toView(task) };
  });
}

function describeChanges(task: Task, patch: Partial<Task>): string[] {
  const changed = <K extends keyof Task>(key: K) => patch[key] !== undefined && patch[key] !== task[key];
  return [
    changed('status') && `Moved from ${STATUS_LABEL[task.status]} to ${STATUS_LABEL[patch.status!]}`,
    changed('priority') && `Changed the priority from ${task.priority} to ${patch.priority}`,
    changed('group') && `Moved from the group “${task.group}” to “${patch.group}”`,
    changed('title') && `Renamed to “${patch.title}”`,
    changed('description') && 'Edited the description',
    changed('due') && (patch.due ? `Set the due date to ${patch.due}` : 'Removed the due date'),
    changed('release') && (patch.release ? `Put it in the release ${patch.release}` : `Took it out of the release ${task.release}`),
  ].filter((text) => text !== false);
}

function placeBefore(file: TaskFile, task: Task, beforeId: string | null) {
  if (beforeId === task.id) return;
  const others = file.tasks.filter((t) => t !== task);
  const at = beforeId === null ? others.length : others.findIndex((t) => t.id === beforeId);
  // The neighbour was deleted meanwhile: the move still counts, at the end.
  others.splice(at === -1 ? others.length : at, 0, task);
  file.tasks = others;
}

export function deleteTask(store: Store, slug: string, id: string, actor: Actor): Promise<{ deleted: string }> {
  return changeTasks(store, slug, actor, (file) => {
    const task = findTask(file, id);
    file.tasks = file.tasks.filter((t) => t !== task);
    return { id, events: [`Deleted “${task.title}”`], result: { deleted: id } };
  });
}

// ---------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------

/** A group is the tasks that name it. A name that differs only in upper and lower case is the group that is there already. */
function groupNamed(tasks: Task[], name: string): string {
  const existing = [DEFAULT_GROUP, ...tasks.map((task) => task.group)];
  return existing.find((group) => group.toLowerCase() === name.toLowerCase()) ?? name;
}

/** With the name of another group, the two become one. It is the group that changes, so its tasks get no line in their history and don't count as updated. */
export function renameGroup(store: Store, slug: string, { group, name }: RenameGroupInput, actor: Actor): Promise<{ group: string }> {
  return changeTasks(store, slug, actor, (file) => {
    const members = file.tasks.filter((task) => task.group === group);
    if (!members.length) throw notFound(`Group “${group}”`);
    const renamed = groupNamed(file.tasks.filter((task) => task.group !== group), name);
    members.forEach((task) => {
      task.group = renamed;
    });
    return { result: { group: renamed } };
  });
}

/** Takes the tasks out of releases that were deleted (records.outOfReleases), and answers which they were. */
export const leaveReleases = (store: Store, slug: string, releaseIds: string[], actor: Actor): Promise<string[]> =>
  changeTasks(store, slug, actor, (file) => ({ result: outOfReleases(file.tasks, releaseIds) }));

// ---------------------------------------------------------------------------
// What a task holds
// ---------------------------------------------------------------------------

/** Changes to what a task holds answer with the whole task, which is what the portal shows them in. */
function changeParts(store: Store, slug: string, taskId: string, actor: Actor, change: (task: Task) => string[]): Promise<TaskView> {
  return changeTasks(store, slug, actor, (file) => {
    const task = findTask(file, taskId);
    const events = change(task);
    if (events.length) touch(task);
    return { id: taskId, events, result: toView(task) };
  });
}

// ---------------------------------------------------------------------------
// Subtasks
// ---------------------------------------------------------------------------

function findSubtask(task: Task, id: string): Subtask {
  const subtask = task.subtasks.find((s) => s.id === id);
  if (!subtask) throw notFound(`Subtask ${id}`);
  return subtask;
}

export function createSubtask(store: Store, slug: string, taskId: string, title: string, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => {
    const subtask = { id: subtaskId(taskId, task.nextSubtask), title, done: false };
    task.nextSubtask += 1;
    task.subtasks.push(subtask);
    return [`Added subtask “${title}”`];
  });
}

export function updateSubtask(store: Store, slug: string, taskId: string, id: string, patch: UpdateSubtaskInput, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => {
    const subtask = findSubtask(task, id);
    const events = [
      patch.title !== undefined && patch.title !== subtask.title && `Renamed subtask “${subtask.title}” to “${patch.title}”`,
      patch.done !== undefined && patch.done !== subtask.done && `${patch.done ? 'Completed' : 'Reopened'} subtask “${patch.title ?? subtask.title}”`,
    ].filter((text) => text !== false);
    Object.assign(subtask, patch);
    return events;
  });
}

export function deleteSubtask(store: Store, slug: string, taskId: string, id: string, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => {
    const subtask = findSubtask(task, id);
    task.subtasks = task.subtasks.filter((s) => s !== subtask);
    return [`Deleted subtask “${subtask.title}”`];
  });
}

// ---------------------------------------------------------------------------
// Changelog
// ---------------------------------------------------------------------------

export function createChangelogEntry(store: Store, slug: string, taskId: string, input: CreateChangelogEntryInput, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => addChange(task, input, actor));
}

export function updateChangelogEntry(store: Store, slug: string, taskId: string, id: string, patch: UpdateChangelogEntryInput, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => editChange(task, id, patch, actor));
}

export function deleteChangelogEntry(store: Store, slug: string, taskId: string, id: string, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => removeChange(task, id, actor));
}

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

export function askQuestion(store: Store, slug: string, taskId: string, input: AskQuestionInput, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => addQuestion(task, input, actor));
}

export function updateQuestion(store: Store, slug: string, taskId: string, id: string, patch: UpdateQuestionInput, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => editQuestion(task, id, patch, actor));
}

export function deleteQuestion(store: Store, slug: string, taskId: string, id: string, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => removeQuestion(task, id, actor));
}
