import type { BugStatus, CreateBugInput, ListBugsInput, UpdateBugInput } from '../schemas/bugs';
import type { AskQuestionInput, CreateChangelogEntryInput, UpdateChangelogEntryInput, UpdateQuestionInput } from '../schemas/records';
import { bugsFile } from '../storage/paths';
import type { Store } from '../storage/store';
import type { Actor } from '../utils/actor';
import { localDate } from '../utils/dates';
import { badRequest, conflict, notFound } from '../utils/errors';
import { BUG_HISTORY, readHistory } from './history';
import { assertReleaseExists } from './milestones';
import {
  addChange, addQuestion, assertFreshText, changeRecords, editChange, editQuestion, mentions, outOfReleases, readRecords, removeChange, removeQuestion, revisionOf, sameTitle, touch, withNote,
  type Change, type RecordFile,
} from './records';
import { bugId, parseBugs, renderBugs, type Bug, type BugFile } from './bugsText';
import { listTasks } from './tasks';

/** A bug as the portal and agents see it. `revision` covers the title and description, as it does for a task. */
export type BugView = Omit<Bug, 'nextQuestion' | 'nextChange' | 'extra'> & { revision: string };
export type BugEvent = { at: string; bugId: string; actor: string; text: string };
export type BugDetails = BugView & { history: BugEvent[] };
/** A bug among others, as agents list them, with its questions. They read the changelog on the bug itself. */
export type BugSummary = Omit<BugView, 'changelog'>;

const STATUS_LABEL: Record<BugStatus, string> = {
  open: 'Open',
  'in-progress': 'In Progress',
  fixed: 'Fixed',
  verified: 'Verified',
  'wont-fix': "Won't Fix",
};

/** Nothing more to do but check it, or nothing at all. */
const RESOLVED: BugStatus[] = ['fixed', 'verified', 'wont-fix'];
/** Done with: an agent sets these only with a note on what confirmed the fix, or why the bug stays. */
const CLOSED: BugStatus[] = ['verified', 'wont-fix'];

/** Still something to do for: reported, being fixed, or fixed and waiting for the developer's check. */
export const isOpenBug = (bug: Pick<Bug, 'status'>) => !CLOSED.includes(bug.status);

const BUGS: RecordFile<BugFile> = { path: bugsFile, parse: parseBugs, render: renderBugs, history: BUG_HISTORY };

const changeBugs = <T>(store: Store, slug: string, actor: Actor, change: (file: BugFile) => Change<T>) => changeRecords(store, slug, actor, BUGS, change);

function toView(bug: Bug): BugView {
  const { nextQuestion: _nextQuestion, nextChange: _nextChange, extra: _extra, ...fields } = bug;
  return { ...fields, revision: revisionOf(bug) };
}

export const toBugSummary = ({ changelog: _changelog, ...bug }: BugView): BugSummary => bug;

function findBug(file: BugFile, id: string): Bug {
  const bug = file.bugs.find((b) => b.id === id);
  if (!bug) throw notFound(`Bug ${id}`);
  return bug;
}

// ---------------------------------------------------------------------------
// Bugs
// ---------------------------------------------------------------------------

export async function listBugs(store: Store, slug: string, { status, severity, tag, search }: ListBugsInput = {}): Promise<BugView[]> {
  const { bugs } = await readRecords(store, slug, BUGS);
  return bugs
    .filter((bug) => (!status || bug.status === status) && (!severity || bug.severity === severity) && (!tag || bug.tags.includes(tag)) && mentions(bug, search))
    .map(toView);
}

export async function getBug(store: Store, slug: string, id: string): Promise<BugDetails> {
  const bug = findBug(await readRecords(store, slug, BUGS), id);
  const history = await readHistory(store, BUG_HISTORY, slug);
  return { ...toView(bug), history: history.filter((event) => event.id === id).map(({ id: bugId, ...event }) => ({ ...event, bugId })) };
}

export async function createBug(store: Store, slug: string, input: CreateBugInput, actor: Actor): Promise<BugView> {
  const { questions, allowDuplicate, ...fields } = input;
  await Promise.all([assertTaskExists(store, slug, fields.task), assertReleaseExists(store, slug, fields.release)]);
  return changeBugs(store, slug, actor, (file) => {
    if (!allowDuplicate) assertNotDuplicate(file, fields.title);
    const id = bugId(slug, file.next);
    const now = new Date().toISOString();
    const resolved = RESOLVED.includes(fields.status) ? now : null;
    const bug: Bug = { ...fields, tags: uniqueTags(fields.tags), id, created: localDate(), updated: now, resolved, questions: [], nextQuestion: 1, changelog: [], nextChange: 1, extra: {} };
    const asked = questions.flatMap((question) => addQuestion(bug, question, actor));
    file.next += 1;
    file.bugs.push(bug);
    return { id, events: [`Reported “${bug.title}”, ${bug.severity}, in ${STATUS_LABEL[bug.status]}`, ...asked], result: toView(bug) };
  });
}

function assertNotDuplicate(file: BugFile, title: string) {
  const twin = file.bugs.find((bug) => sameTitle(bug.title, title));
  if (twin) throw conflict(`${twin.id} (${STATUS_LABEL[twin.status]}) has the same title. Update or reopen it, or set allowDuplicate if this really is another bug`);
}

/** A bug can only belong to a task that is there. */
async function assertTaskExists(store: Store, slug: string, taskId: string | null | undefined) {
  if (!taskId) return;
  const tasks = await listTasks(store, slug);
  if (!tasks.some((task) => task.id === taskId)) throw notFound(`Task ${taskId}`);
}

export async function updateBug(store: Store, slug: string, id: string, input: UpdateBugInput, actor: Actor): Promise<BugView> {
  const { note, revision, tags, ...fields } = input;
  const patch = { ...fields, ...(tags && { tags: uniqueTags(tags) }) };
  await Promise.all([assertTaskExists(store, slug, patch.task), assertReleaseExists(store, slug, patch.release)]);
  return changeBugs(store, slug, actor, (file) => {
    const bug = findBug(file, id);
    assertFreshText(bug, patch, revision, actor, 'get_bug');
    assertNoteOnClosing(bug, patch.status, note, actor);

    const events = describeChanges(bug, patch);
    if (patch.status) bug.resolved = resolvedAt(bug, patch.status);
    Object.assign(bug, patch);
    if (events.length) touch(bug);
    return { id, events: withNote(events, note), result: toView(bug) };
  });
}

function assertNoteOnClosing(bug: Bug, status: BugStatus | undefined, note: string | undefined, actor: Actor) {
  if (actor.source !== 'mcp' || !status || status === bug.status || !CLOSED.includes(status) || note) return;
  const why = status === 'verified' ? 'what confirmed that the fix works. If nobody checked it yet, use fixed' : 'why it stays as it is';
  throw badRequest(`Say in note ${why}`);
}

/** The first moment it was resolved stays, from fixed to verified; going back to open work clears it. */
function resolvedAt(bug: Bug, status: BugStatus): string | null {
  if (!RESOLVED.includes(status)) return null;
  return RESOLVED.includes(bug.status) && bug.resolved ? bug.resolved : new Date().toISOString();
}

function describeChanges(bug: Bug, patch: Partial<Bug>): string[] {
  const changed = <K extends keyof Bug>(key: K) => patch[key] !== undefined && patch[key] !== bug[key];
  return [
    changed('status') && `Moved from ${STATUS_LABEL[bug.status]} to ${STATUS_LABEL[patch.status!]}`,
    changed('severity') && `Changed the severity from ${bug.severity} to ${patch.severity}`,
    changed('task') && (patch.task ? `Linked it to ${patch.task}` : `Unlinked it from ${bug.task}`),
    changed('release') && (patch.release ? `Put it in the release ${patch.release}` : `Took it out of the release ${bug.release}`),
    ...(patch.tags ? describeTags(bug.tags, patch.tags) : []),
    changed('title') && `Renamed to “${patch.title}”`,
    changed('description') && 'Edited the description',
  ].filter((text) => text !== false);
}

/** Each tag once, in the order given. */
const uniqueTags = (tags: string[]) => [...new Set(tags)];

function describeTags(before: string[], after: string[]): string[] {
  const added = after.filter((tag) => !before.includes(tag));
  const removed = before.filter((tag) => !after.includes(tag));
  return [added.length > 0 && `Tagged it ${added.join(', ')}`, removed.length > 0 && `Took off the ${removed.length === 1 ? 'tag' : 'tags'} ${removed.join(', ')}`].filter((text) => text !== false);
}

/** Takes the bugs out of releases that were deleted (records.outOfReleases), and answers which they were. */
export const leaveReleases = (store: Store, slug: string, releaseIds: string[], actor: Actor): Promise<string[]> =>
  changeBugs(store, slug, actor, (file) => ({ result: outOfReleases(file.bugs, releaseIds) }));

export function deleteBug(store: Store, slug: string, id: string, actor: Actor): Promise<{ deleted: string }> {
  return changeBugs(store, slug, actor, (file) => {
    const bug = findBug(file, id);
    file.bugs = file.bugs.filter((b) => b !== bug);
    return { id, events: [`Deleted “${bug.title}”`], result: { deleted: id } };
  });
}

// ---------------------------------------------------------------------------
// What a bug holds
// ---------------------------------------------------------------------------

/** Changes to what a bug holds answer with the whole bug, which is what the portal shows them in. */
function changeParts(store: Store, slug: string, id: string, actor: Actor, change: (bug: Bug) => string[]): Promise<BugView> {
  return changeBugs(store, slug, actor, (file) => {
    const bug = findBug(file, id);
    const events = change(bug);
    if (events.length) touch(bug);
    return { id, events, result: toView(bug) };
  });
}

// ---------------------------------------------------------------------------
// Changelog
// ---------------------------------------------------------------------------

export const createBugChangelogEntry = (store: Store, slug: string, id: string, input: CreateChangelogEntryInput, actor: Actor) =>
  changeParts(store, slug, id, actor, (bug) => addChange(bug, input, actor));

export const updateBugChangelogEntry = (store: Store, slug: string, id: string, entryId: string, patch: UpdateChangelogEntryInput, actor: Actor) =>
  changeParts(store, slug, id, actor, (bug) => editChange(bug, entryId, patch, actor));

export const deleteBugChangelogEntry = (store: Store, slug: string, id: string, entryId: string, actor: Actor) =>
  changeParts(store, slug, id, actor, (bug) => removeChange(bug, entryId, actor));

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

export const askBugQuestion = (store: Store, slug: string, id: string, input: AskQuestionInput, actor: Actor) =>
  changeParts(store, slug, id, actor, (bug) => addQuestion(bug, input, actor));

export const updateBugQuestion = (store: Store, slug: string, id: string, questionId: string, patch: UpdateQuestionInput, actor: Actor) =>
  changeParts(store, slug, id, actor, (bug) => editQuestion(bug, questionId, patch, actor));

export const deleteBugQuestion = (store: Store, slug: string, id: string, questionId: string, actor: Actor) =>
  changeParts(store, slug, id, actor, (bug) => removeQuestion(bug, questionId, actor));
