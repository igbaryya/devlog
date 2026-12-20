import { dumpYaml, normalizeText, parseDocument, parseYaml, renderDocument, type Metadata } from '../storage/frontmatter';
import { DEVELOPER } from '../utils/actor';
import { unreadable } from '../utils/errors';

/**
 * What tasks.md, bugs.md and milestones.md have in common: a header with the number the next record gets, then every record as
 * its own frontmatter block and Markdown body. A body is the title, the description, and the lists DevLog keeps after it: the
 * questions first and the changelog last. Pure functions only.
 */

/** Something that was changed for a task or a bug, and where to find it in the code. */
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

/** Something only the developer can decide, asked by an agent with the options it weighed. */
export interface Question {
  id: string;
  /** The day it was asked. Null for one typed into the file by hand. */
  date: string | null;
  /** Who asked: the name of an agent, or the developer for one typed by hand. */
  by: string;
  text: string;
  /** What the asker weighed, each a whole answer. None for an open question. */
  options: string[];
  /** The option the asker would pick, counted from 1. */
  recommended: number | null;
  answer: Answer | null;
}

export interface Answer {
  /** The option chosen, counted from 1. Null for an answer in the developer's own words alone. */
  choice: number | null;
  /** The developer's words, beside the choice or instead of it. */
  text: string;
  /** The day it was answered. Null for one typed into the file by hand. */
  date: string | null;
  /** The developer, or the agent that passed on what the developer told it in a session. */
  by: string;
}

export type Block = { data: Metadata; body: string };

/** A frontmatter block that has an `id` line. A horizontal rule in a description doesn't match. */
const RECORD_BLOCK = /^---\n((?:[A-Za-z_]+:.*\n|[ \t]+.*\n|- .*\n)*?id: \S+-\d+ *\n(?:[A-Za-z_]+:.*\n|[ \t]+.*\n|- .*\n)*?)---(?:\n|$)/gm;
const LOOKS_LIKE_METADATA = /^---\n(?=[A-Za-z_]+:)/gm;
const CHANGELOG_HEADING = /^## Changelog *$/;
/** ID, day, who, commits, then the text, which may have a | of its own. A line typed by hand is only text. */
const CHANGE = /^- (?:(\S+_c\d+) \| (\S+) \| ([^|]+) \| ([^|]+) \| )?(.+)$/;
/** Stands where an entry has no day or no commits. */
const NONE = '-';
const QUESTIONS_HEADING = /^## Questions *$/;
/** ID, day, who asked, then the question. A line typed by hand is only the question. */
const QUESTION = /^- (?:(\S+_q\d+) \| (\S+) \| ([^|]+) \| )?(.+)$/;
/** Under its question, numbered from 1. */
const OPTION = /^ {2,4}(\d+)\. (.+)$/;
const RECOMMENDED = ' (recommended)';
/** Under the options. Its first line has the day, who, and the option chosen; the developer's words may go on over more lines. */
const ANSWER = /^ {2,4}>(?: (.*))?$/;
const ANSWERED = /^(\S+) \| ([^|]+) \| (\d+|-) \|(?: (.*))?$/;
const QUESTION_LINE = new RegExp([QUESTION, OPTION, ANSWER].map((line) => line.source).join('|'));

export const changelogEntryId = (ownerId: string, number: number) => `${ownerId}_c${number}`;
export const questionId = (ownerId: string, number: number) => `${ownerId}_q${number}`;

/** The header's fields, and each record's frontmatter with the body under it. */
export function parseBlocks(text: string, file: string): { header: Metadata; blocks: Block[] } {
  const source = normalizeText(text);
  const found = [...source.matchAll(RECORD_BLOCK)];
  const header = parseDocument(source.slice(0, found[0]?.index ?? source.length), file).data;
  const blocks = found.map((block, i) => ({
    data: parseYaml(block[1], file),
    body: source.slice(block.index + block[0].length, found[i + 1]?.index ?? source.length).trim(),
  }));
  return { header, blocks };
}

const trailingNumber = (id: string) => Number(id.match(/(\d+)$/)?.[1] ?? 0);

/** The number the next one gets: past the stored one, and past every ID there is. */
export const nextAfter = (stored: unknown, ids: string[]) => Math.max(Number(stored) || 1, ...ids.map((id) => trailingNumber(id) + 1));

/** A line typed into the file by hand has no ID yet: it gets the next free one. */
export function withIds<T extends { id: string | null }>(items: T[], stored: unknown, toId: (number: number) => string) {
  let next = nextAfter(stored, items.flatMap((item) => item.id ?? []));
  const numbered = items.map((item) => ({ ...item, id: item.id ?? toId(next++) }));
  return { items: numbered, next };
}

export function oneOf<T extends string>(allowed: readonly T[], value: unknown, what: string, file: string): T {
  if (allowed.includes(value as T)) return value as T;
  throw unreadable(file, `${what} "${value}", which is not one of ${allowed.join(', ')}`);
}

/** The list that ends a text, under the last heading by its name. With anything else under it, it is part of what was written before. */
export function takeList(lines: string[], heading: RegExp, item: RegExp): { before: string[]; list: string[] } {
  const at = lines.findLastIndex((line) => heading.test(line));
  const list = at === -1 ? [] : lines.slice(at + 1).filter((line) => line.trim());
  const isList = at !== -1 && list.every((line) => item.test(line));
  return isList ? { before: lines.slice(0, at), list } : { before: lines, list: [] };
}

/** The heading a task's or a bug's text is under. A milestone's goal and a release's notes have headings of their own. */
const DESCRIPTION = 'Description';

/** What is left of a body once its lists are taken off, without the title and the heading of the text under it. */
export const descriptionOf = (lines: string[], heading = DESCRIPTION) =>
  lines
    .join('\n')
    .replace(/^# .*(?:\n+|$)/, '')
    .replace(new RegExp(`^## ${heading} *(?:\\n+|$)`), '')
    .trim();

/** The changelog that ends a body, each entry with its ID, and the lines before it. */
export function takeChangelog(lines: string[], ownerId: string, stored: unknown) {
  const log = takeList(lines, CHANGELOG_HEADING, CHANGE);
  const changelog = withIds(log.list.map(toChange), stored, (number) => changelogEntryId(ownerId, number));
  return { before: log.before, changelog: changelog.items, nextChange: changelog.next };
}

function toChange(line: string): Omit<ChangelogEntry, 'id'> & { id: string | null } {
  const [, id, date = NONE, by = DEVELOPER, commits = NONE, text] = line.match(CHANGE)!;
  return { id: id ?? null, date: date === NONE ? null : date, by: by.trim(), text: text.trim(), commits: commits.trim() === NONE ? [] : commits.split(',').map((commit) => commit.trim()) };
}

type Asked = Omit<Question, 'id'> & { id: string | null };

/** The questions that end what is left of a body once the lists after them are taken, each with its ID, and the lines before them. */
export function takeQuestions(lines: string[], ownerId: string, stored: unknown) {
  const asked = takeList(lines, QUESTIONS_HEADING, QUESTION_LINE);
  // Options or an answer with no question above them aren't a list DevLog keeps.
  const list = !asked.list.length || QUESTION.test(asked.list[0]) ? asked : { before: lines, list: [] };
  const questions = withIds(toQuestions(list.list), stored, (number) => questionId(ownerId, number));
  return { before: list.before, questions: questions.items, nextQuestion: questions.next };
}

/** Each question line starts a question; the options and the answer under it are its own. */
function toQuestions(lines: string[]): Asked[] {
  const questions: Asked[] = [];
  for (const line of lines) {
    if (QUESTION.test(line)) questions.push(toQuestion(line));
    else if (OPTION.test(line)) addOption(questions.at(-1)!, line.match(OPTION)![2]);
    else addAnswerLine(questions.at(-1)!, line.match(ANSWER)![1] ?? '');
  }
  return questions.map(withValidChoice);
}

function toQuestion(line: string): Asked {
  const [, id, date = NONE, by = DEVELOPER, text] = line.match(QUESTION)!;
  return { id: id ?? null, date: date === NONE ? null : date, by: by.trim(), text: text.trim(), options: [], recommended: null, answer: null };
}

function addOption(question: Asked, text: string) {
  const recommended = text.endsWith(RECOMMENDED);
  question.options.push((recommended ? text.slice(0, -RECOMMENDED.length) : text).trim());
  if (recommended) question.recommended = question.options.length;
}

/** The first line of an answer says who gave it, unless it was typed by hand; the lines after it go on with the words. */
function addAnswerLine(question: Asked, text: string) {
  if (question.answer) {
    question.answer.text += `\n${text}`;
    return;
  }
  const [, date, by, choice, words = ''] = text.match(ANSWERED) ?? ['', NONE, DEVELOPER, NONE, text];
  question.answer = { choice: choice === NONE ? null : Number(choice), text: words, date: date === NONE ? null : date, by: by.trim() };
}

/** A number edited by hand that points past the options chooses none. */
function withValidChoice(question: Asked): Asked {
  const { answer, options } = question;
  if (!answer?.choice || answer.choice <= options.length) return question;
  return { ...question, answer: { ...answer, choice: null } };
}

export const renderFile = (header: Metadata, title: string, records: string[]) => [renderDocument(header, title), ...records].join('\n');

/** A record's frontmatter, then its title, its description under `heading` and the lists DevLog keeps, each left out while empty. */
export function renderRecord(metadata: Metadata, { title, description }: { title: string; description: string }, lists: string[], heading = DESCRIPTION): string {
  const body = [`# ${title}`, description && `## ${heading}\n\n${escapeMetadata(description)}`, ...lists].filter(Boolean).join('\n\n');
  return `---\n${dumpYaml(metadata)}\n---\n\n${body}\n`;
}

/** Left out of the file until there is something to count. */
export const countOf = (next: number) => (next > 1 ? next : null);

/** A blank line keeps `---` above a `key: value` line a horizontal rule, instead of the start of a record. */
const escapeMetadata = (text: string) => text.replace(LOOKS_LIKE_METADATA, '---\n\n');

export const renderChangelog = ({ changelog, description }: { changelog: ChangelogEntry[]; description: string }) =>
  renderList('## Changelog', changelog.map((c) => `- ${[c.id, c.date ?? NONE, c.by, c.commits.join(', ') || NONE, c.text].join(' | ')}`), CHANGELOG_HEADING, description);

export const renderQuestions = ({ questions, description }: { questions: Question[]; description: string }) =>
  renderList('## Questions', questions.map(renderQuestion), QUESTIONS_HEADING, description);

function renderQuestion({ id, date, by, text, options, recommended, answer }: Question): string {
  const choices = options.map((option, i) => `  ${i + 1}. ${option}${recommended === i + 1 ? RECOMMENDED : ''}`);
  return [`- ${[id, date ?? NONE, by, text].join(' | ')}`, ...choices, ...renderAnswer(answer)].join('\n');
}

function renderAnswer(answer: Answer | null): string[] {
  if (!answer) return [];
  const [first, ...more] = answer.text.split('\n');
  const quoted = (line: string) => `  >${line && ` ${line}`}`;
  return [quoted(`${[answer.date ?? NONE, answer.by, answer.choice ?? NONE].join(' | ')} |${first && ` ${first}`}`), ...more.map(quoted)];
}

/** Written even when empty if the description has a heading by that name, so the description keeps its own. */
export function renderList(title: string, lines: string[], heading: RegExp, description: string): string {
  if (!lines.length && !description.split('\n').some((line) => heading.test(line))) return '';
  return [title, lines.join('\n')].join('\n\n').trim();
}
