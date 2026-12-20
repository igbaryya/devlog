import { isDeepStrictEqual } from 'util';
import type { AnswerInput, AskQuestionInput, CreateChangelogEntryInput, UpdateChangelogEntryInput, UpdateQuestionInput } from '../schemas/records';
import type { Store } from '../storage/store';
import { DEVELOPER, type Actor } from '../utils/actor';
import { localDate } from '../utils/dates';
import { badRequest, conflict, notFound } from '../utils/errors';
import { fingerprint } from '../utils/hash';
import { recordHistory, type HistoryLog } from './history';
import { getProject } from './projects';
import { changelogEntryId, questionId, type ChangelogEntry, type Question } from './recordsText';

/**
 * How tasks and bugs are changed. Both are kept in one file per project, changed only under the project's lock, with every
 * change in a history. Agents can't overwrite a title or description blind, and what the developer wrote in a changelog or
 * answered to a question stays theirs.
 */

/** Where one kind of record is kept, and how its file reads and writes. */
export interface RecordFile<F> {
  path: (slug: string) => string;
  parse: (text: string, path: string) => F;
  render: (slug: string, file: F) => string;
  history: HistoryLog;
}

export async function readRecords<F>(store: Store, slug: string, kind: RecordFile<F>): Promise<F> {
  await getProject(store, slug);
  return kind.parse((await store.read(kind.path(slug))) ?? '', kind.path(slug));
}

/** `events` go into the history of the record `id`. A change that is about none in particular has none. */
export type Change<T> = { result: T; id?: string; events?: string[] };

/** The only way records change: read, change and write back while holding the project's lock, then record what happened. */
export function changeRecords<F, T>(store: Store, slug: string, actor: Actor, kind: RecordFile<F>, change: (file: F) => Change<T>): Promise<T> {
  return store.withLock(slug, async () => {
    const file = await readRecords(store, slug, kind);
    const { result, id, events = [] } = change(file);
    await store.write(kind.path(slug), kind.render(slug, file));
    if (id) await recordHistory(store, kind.history, slug, actor, id, events);
    return result;
  });
}

type Written = { id: string; title: string; description: string; updated: string | null };

/** Covers the title and description: the parts where an overwrite loses words. */
export const revisionOf = ({ title, description }: Pick<Written, 'title' | 'description'>) => fingerprint(`${title}\n${description}`);

export function touch(record: Pick<Written, 'updated'>) {
  record.updated = new Date().toISOString();
}

/** `readWith` is the tool an agent reads the record with. */
export function assertFreshText(record: Omit<Written, 'updated'>, patch: Partial<Pick<Written, 'title' | 'description'>>, revision: string | undefined, actor: Actor, readWith: string) {
  const rewrites = (patch.title ?? record.title) !== record.title || (patch.description ?? record.description) !== record.description;
  if (!rewrites) return;
  if (!revision && actor.source === 'mcp') throw conflict(`Read ${record.id} with ${readWith} first, then send its revision with the new title or description`);
  if (revision && revision !== revisionOf(record)) throw conflict(`The title or description of ${record.id} changed since you opened it. Read it again so you don't overwrite that`);
}

/** The note belongs to the change as a whole, so it goes on its first line; with nothing changed it is a line of its own. */
export function withNote(events: string[], note: string | undefined): string[] {
  if (!note) return events;
  const [first, ...rest] = events;
  return first ? [`${first}: ${note}`, ...rest] : [`Note: ${note}`];
}

const comparable = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Titles that differ only in upper and lower case, spaces or punctuation say the same. */
export const sameTitle = (a: string, b: string) => comparable(a) === comparable(b);

/** For a list's search field: the words anywhere in the ID, title or description. */
export const mentions = ({ id, title, description }: Omit<Written, 'updated'>, search: string | undefined) => !search || `${id} ${title} ${description}`.toLowerCase().includes(search.toLowerCase());

/**
 * Takes records out of releases that were deleted, and answers which they were. They stay where they are, in no release. It is the
 * release that changed, so they get no line in their history and don't count as updated, as when a group is renamed.
 */
export function outOfReleases(records: { id: string; release: string | null }[], releaseIds: string[]): string[] {
  const members = records.filter((record) => record.release !== null && releaseIds.includes(record.release));
  members.forEach((record) => {
    record.release = null;
  });
  return members.map((record) => record.id);
}

// ---------------------------------------------------------------------------
// Changelog: each change answers with what goes into the history
// ---------------------------------------------------------------------------

type WithChangelog = { id: string; changelog: ChangelogEntry[]; nextChange: number };

function findEntry(owner: WithChangelog, id: string): ChangelogEntry {
  const entry = owner.changelog.find((c) => c.id === id);
  if (!entry) throw notFound(`Changelog entry ${id}`);
  return entry;
}

/** What the developer wrote is theirs, as in the journal. */
function assertMayChange(entry: ChangelogEntry, actor: Actor) {
  if (actor.source === 'mcp' && entry.by === DEVELOPER) throw conflict(`The developer wrote ${entry.id}. Leave it as it is, and add an entry of your own if something is missing`);
}

const describeEntry = ({ text, commits }: Pick<ChangelogEntry, 'text' | 'commits'>) => `“${text}”${commits.length ? ` (${commits.join(', ')})` : ''}`;

export function addChange(owner: WithChangelog, { text, commits, date = localDate() }: CreateChangelogEntryInput, actor: Actor): string[] {
  const entry = { id: changelogEntryId(owner.id, owner.nextChange), date, by: actor.name, text, commits };
  owner.nextChange += 1;
  owner.changelog.push(entry);
  return [`Added to the changelog: ${describeEntry(entry)}`];
}

export function editChange(owner: WithChangelog, id: string, patch: UpdateChangelogEntryInput, actor: Actor): string[] {
  const entry = findEntry(owner, id);
  assertMayChange(entry, actor);
  const edited = { ...entry, ...patch };
  if (isDeepStrictEqual(edited, entry)) return [];
  Object.assign(entry, edited, { by: actor.name });
  return [`Edited the changelog: ${describeEntry(entry)}`];
}

export function removeChange(owner: WithChangelog, id: string, actor: Actor): string[] {
  const entry = findEntry(owner, id);
  assertMayChange(entry, actor);
  owner.changelog = owner.changelog.filter((c) => c !== entry);
  return [`Deleted from the changelog: ${describeEntry(entry)}`];
}

// ---------------------------------------------------------------------------
// Questions: agents ask, the developer answers
// ---------------------------------------------------------------------------

type WithQuestions = { id: string; questions: Question[]; nextQuestion: number };
type Wording = Omit<UpdateQuestionInput, 'answer'>;

/** How much of an answer the history keeps: enough to know which way it went. */
const ANSWER_IN_HISTORY = 200;

function findQuestion(owner: WithQuestions, id: string): Question {
  const question = owner.questions.find((q) => q.id === id);
  if (!question) throw notFound(`Question ${id}`);
  return question;
}

/** Once answered, a question is a decision; and a question the developer typed in is theirs. An agent rewords or withdraws only its own open ones. */
function assertMayChangeQuestion(question: Question, actor: Actor) {
  if (actor.source !== 'mcp') return;
  if (question.answer) throw conflict(`${question.id} is answered, which makes it a decision: it stays as it is. Ask a new question if something is still open`);
  if (question.by === DEVELOPER) throw conflict(`The developer asked ${question.id}. Leave it as it is`);
}

/** The developer's answer is theirs. An agent only passes on what it was told in a session, and may correct that. */
function assertMayAnswer(question: Question, actor: Actor) {
  if (actor.source === 'mcp' && question.answer?.by === DEVELOPER) {
    throw conflict(`The developer answered ${question.id}. Leave the answer as it is, and ask a new question if something is still open`);
  }
}

export function addQuestion(owner: WithQuestions, { question: text, options, recommended }: AskQuestionInput, actor: Actor): string[] {
  owner.questions.push({ id: questionId(owner.id, owner.nextQuestion), date: localDate(), by: actor.name, text, options, recommended, answer: null });
  owner.nextQuestion += 1;
  return [`Asked “${text}”`];
}

export function editQuestion(owner: WithQuestions, id: string, { answer, ...wording }: UpdateQuestionInput, actor: Actor): string[] {
  const question = findQuestion(owner, id);
  return [...reword(question, wording, actor), ...(answer === undefined ? [] : setAnswer(question, answer, actor))];
}

function reword(question: Question, { question: text = question.text, options = question.options, recommended }: Wording, actor: Actor): string[] {
  // New options without a pick of their own drop a pick that no longer points at one.
  const pick = recommended === undefined ? question.recommended : recommended;
  const edited = { text, options, recommended: pick && pick <= options.length ? pick : null };
  if (isDeepStrictEqual(edited, { text: question.text, options: question.options, recommended: question.recommended })) return [];
  assertMayChangeQuestion(question, actor);
  Object.assign(question, edited);
  return [`Reworded the question “${text}”`];
}

function setAnswer(question: Question, answer: AnswerInput | null, actor: Actor): string[] {
  assertMayAnswer(question, actor);
  if (answer?.choice && answer.choice > question.options.length) throw badRequest(`${question.id} has ${question.options.length || 'no'} options to choose from`);
  if (isDeepStrictEqual(answer, question.answer && { choice: question.answer.choice, text: question.answer.text })) return [];
  question.answer = answer && { ...answer, date: localDate(), by: actor.name };
  if (!question.answer) return [`Took back the answer to “${question.text}”`];
  return [`${actor.source === 'mcp' ? 'Passed on the answer to' : 'Answered'} “${question.text}”${describeAnswer(question.options, question.answer)}`];
}

/** ` with “the option”: the developer's words`, each part only when there is one. */
function describeAnswer(options: string[], { choice, text }: AnswerInput): string {
  const words = text.length > ANSWER_IN_HISTORY ? `${text.slice(0, ANSWER_IN_HISTORY - 1)}…` : text;
  return `${choice ? ` with “${options[choice - 1]}”` : ''}${words && `: ${words}`}`;
}

export function removeQuestion(owner: WithQuestions, id: string, actor: Actor): string[] {
  const question = findQuestion(owner, id);
  assertMayChangeQuestion(question, actor);
  owner.questions = owner.questions.filter((q) => q !== question);
  return [`Deleted the question “${question.text}”`];
}
