import { isDeepStrictEqual } from 'util';
import {
  DEFAULT_GROUP,
  type CreateChangelogEntryInput,
  type CreateTaskInput,
  type ListTasksInput,
  type RenameGroupInput,
  type TaskStatus,
  type UpdateChangelogEntryInput,
  type UpdateSubtaskInput,
  type UpdateTaskInput,
} from '../schemas/tasks';
import { tasksFile } from '../storage/paths';
import type { Store } from '../storage/store';
import { DEVELOPER, type Actor } from '../utils/actor';
import { localDate } from '../utils/dates';
import { badRequest, conflict, notFound } from '../utils/errors';
import { fingerprint } from '../utils/hash';
import { readHistory, recordHistory, type TaskEvent } from './history';
import { getProject, taskPrefix } from './projects';
import { changelogEntryId, parseTasks, renderTasks, subtaskId, type ChangelogEntry, type Subtask, type Task, type TaskFile } from './tasksText';

/** A task as the portal and agents see it. `revision` covers the title and description: the parts where an overwrite loses words. */
export type TaskView = Omit<Task, 'nextSubtask' | 'nextChange' | 'extra'> & { revision: string };
export type TaskDetails = TaskView & { history: TaskEvent[] };
/** A task among others, as agents list them. The changelog only grows, so they read it on the task itself. */
export type TaskSummary = Omit<TaskView, 'changelog'>;

const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'Todo',
  'in-progress': 'In Progress',
  'in-review': 'In Review',
  done: 'Done',
  blocked: 'Blocked',
};

const revisionOf = (task: Task) => fingerprint(`${task.title}\n${task.description}`);

function toView(task: Task): TaskView {
  const { nextSubtask: _nextSubtask, nextChange: _nextChange, extra: _extra, ...fields } = task;
  return { ...fields, revision: revisionOf(task) };
}

export const toSummary = ({ changelog: _changelog, ...task }: TaskView): TaskSummary => task;

async function readTasks(store: Store, slug: string): Promise<TaskFile> {
  await getProject(store, slug);
  return parseTasks((await store.read(tasksFile(slug))) ?? '', tasksFile(slug));
}

/** `events` go into the history of the task they are about. A change that is about no task in particular has none. */
type Change<T> = { result: T; taskId?: string; events?: string[] };

/** The only way tasks change: read, change and write back while holding the project's lock, then record what happened. */
function changeTasks<T>(store: Store, slug: string, actor: Actor, change: (file: TaskFile) => Change<T>): Promise<T> {
  return store.withLock(slug, async () => {
    const file = await readTasks(store, slug);
    const { result, taskId, events = [] } = change(file);
    await store.write(tasksFile(slug), renderTasks(slug, file));
    if (taskId) await recordHistory(store, slug, actor, taskId, events);
    return result;
  });
}

function findTask(file: TaskFile, id: string): Task {
  const task = file.tasks.find((t) => t.id === id);
  if (!task) throw notFound(`Task ${id}`);
  return task;
}

function touch(task: Task) {
  task.updated = new Date().toISOString();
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
  return !search || `${task.id} ${task.title} ${task.description}`.toLowerCase().includes(search.toLowerCase());
}

export async function getTask(store: Store, slug: string, id: string): Promise<TaskDetails> {
  const task = findTask(await readTasks(store, slug), id);
  const history = await readHistory(store, slug);
  return { ...toView(task), history: history.filter((event) => event.taskId === id) };
}

export function createTask(store: Store, slug: string, input: CreateTaskInput, actor: Actor): Promise<TaskView> {
  const { subtasks, allowDuplicate, ...fields } = input;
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
      changelog: [],
      nextChange: 1,
      extra: {},
    };
    file.next += 1;
    file.tasks.push(task);
    return { taskId: id, events: [`Created “${task.title}” in ${STATUS_LABEL[task.status]}`], result: toView(task) };
  });
}

const comparable = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function assertNotDuplicate(file: TaskFile, title: string) {
  const twin = file.tasks.find((task) => comparable(task.title) === comparable(title));
  if (twin) throw conflict(`${twin.id} (${STATUS_LABEL[twin.status]}) has the same title. Update or reopen it, or set allowDuplicate if this really is separate work`);
}

export function updateTask(store: Store, slug: string, id: string, input: UpdateTaskInput, actor: Actor): Promise<TaskView> {
  const { beforeId, note, revision, ...patch } = input;
  return changeTasks(store, slug, actor, (file) => {
    const task = findTask(file, id);
    assertFreshText(task, patch, revision, actor);
    if (actor.source === 'mcp' && patch.status === 'done' && task.status !== 'done' && !note) {
      throw badRequest(`Say in note what confirmed that ${id} is finished. If it isn't confirmed yet, use in-review or in-progress`);
    }

    if (patch.group) patch.group = groupNamed(file.tasks, patch.group);
    const events = describeChanges(task, patch);
    if (patch.status && patch.status !== task.status) task.completed = patch.status === 'done' ? new Date().toISOString() : null;
    Object.assign(task, patch);
    if (events.length) touch(task);
    if (beforeId !== undefined) placeBefore(file, task, beforeId);
    return { taskId: id, events: withNote(events, note), result: toView(task) };
  });
}

function assertFreshText(task: Task, patch: Partial<Task>, revision: string | undefined, actor: Actor) {
  const rewrites = (patch.title ?? task.title) !== task.title || (patch.description ?? task.description) !== task.description;
  if (!rewrites) return;
  if (!revision && actor.source === 'mcp') throw conflict(`Read ${task.id} with get_task first, then send its revision with the new title or description`);
  if (revision && revision !== revisionOf(task)) throw conflict(`The title or description of ${task.id} changed since you opened it. Read it again so you don't overwrite that`);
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
  ].filter((text) => text !== false);
}

/** The note belongs to the change as a whole, so it goes on its first line; with nothing changed it is a line of its own. */
function withNote(events: string[], note: string | undefined): string[] {
  if (!note) return events;
  const [first, ...rest] = events;
  return first ? [`${first}: ${note}`, ...rest] : [`Note: ${note}`];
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
    return { taskId: id, events: [`Deleted “${task.title}”`], result: { deleted: id } };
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

// ---------------------------------------------------------------------------
// What a task holds
// ---------------------------------------------------------------------------

/** Changes to what a task holds answer with the whole task, which is what the portal shows them in. */
function changeParts(store: Store, slug: string, taskId: string, actor: Actor, change: (task: Task) => string[]): Promise<TaskView> {
  return changeTasks(store, slug, actor, (file) => {
    const task = findTask(file, taskId);
    const events = change(task);
    if (events.length) touch(task);
    return { taskId, events, result: toView(task) };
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

function findChangelogEntry(task: Task, id: string): ChangelogEntry {
  const entry = task.changelog.find((c) => c.id === id);
  if (!entry) throw notFound(`Changelog entry ${id}`);
  return entry;
}

/** What the developer wrote is theirs, as in the journal. */
function assertMayChange(entry: ChangelogEntry, actor: Actor) {
  if (actor.source === 'mcp' && entry.by === DEVELOPER) throw conflict(`The developer wrote ${entry.id}. Leave it as it is, and add an entry of your own if something is missing`);
}

const describeEntry = ({ text, commits }: Pick<ChangelogEntry, 'text' | 'commits'>) => `“${text}”${commits.length ? ` (${commits.join(', ')})` : ''}`;

export function createChangelogEntry(store: Store, slug: string, taskId: string, input: CreateChangelogEntryInput, actor: Actor): Promise<TaskView> {
  const { text, commits, date = localDate() } = input;
  return changeParts(store, slug, taskId, actor, (task) => {
    const entry = { id: changelogEntryId(taskId, task.nextChange), date, by: actor.name, text, commits };
    task.nextChange += 1;
    task.changelog.push(entry);
    return [`Added to the changelog: ${describeEntry(entry)}`];
  });
}

export function updateChangelogEntry(store: Store, slug: string, taskId: string, id: string, patch: UpdateChangelogEntryInput, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => {
    const entry = findChangelogEntry(task, id);
    assertMayChange(entry, actor);
    const edited = { ...entry, ...patch };
    if (isDeepStrictEqual(edited, entry)) return [];
    Object.assign(entry, edited, { by: actor.name });
    return [`Edited the changelog: ${describeEntry(entry)}`];
  });
}

export function deleteChangelogEntry(store: Store, slug: string, taskId: string, id: string, actor: Actor): Promise<TaskView> {
  return changeParts(store, slug, taskId, actor, (task) => {
    const entry = findChangelogEntry(task, id);
    assertMayChange(entry, actor);
    task.changelog = task.changelog.filter((c) => c !== entry);
    return [`Deleted from the changelog: ${describeEntry(entry)}`];
  });
}
