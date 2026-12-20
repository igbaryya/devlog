import MiniSearch from 'minisearch';
import type { BugSeverity, BugStatus } from '../schemas/bugs';
import type { TaskPriority, TaskStatus } from '../schemas/tasks';
import type { Store } from '../storage/store';
import { localDate } from '../utils/dates';
import { fingerprint } from '../utils/hash';
import { listBugs, type BugView } from './bugs';
import { readEntries, type JournalEntry } from './journal';
import { placedPassages, plainText, type PlacedPassage } from './journalText';
import { getProject } from './projects';
import { buildLexicon, DEVELOPER_WORDS, phrasesAt, type Lexicon } from './relatedWords';
import { toWords, type Word } from './searchText';
import { listTasks, type TaskView } from './tasks';

/**
 * Everything written in a project, cut into passages: one bullet or paragraph of a journal entry, or the title, one
 * description block, one subtask or one changelog entry of a task or a bug. A passage is about one thing, so words found together in one belong together.
 */

/** What a search result is: a day of the journal, a task or a bug. */
export interface SearchDocument {
  kind: 'journal' | 'task' | 'bug';
  /** The date of a day, the ID of a task or a bug. */
  id: string;
  /** The day itself, or the day the task or bug last changed. */
  date: string;
  task: { title: string; status: TaskStatus; priority: TaskPriority } | null;
  bug: { title: string; status: BugStatus; severity: BugSeverity } | null;
}

export interface Passage {
  document: SearchDocument;
  section: string | null;
  text: string;
  words: Word[];
  /** The bold words a bullet opens with, or a task's title: they name what the passage is about, so they count twice. */
  lead: string;
}

export interface SearchIndex {
  documents: SearchDocument[];
  passages: Passage[];
  /** Passages by their position in `passages`. Holds word forms, and a marker wherever a related wording occurs. */
  engine: MiniSearch;
  lexicon: Lexicon;
  /** Every word as it is written, with how often it occurs. */
  spellings: Map<string, number>;
}

type Source = { entries: JournalEntry[]; tasks: TaskView[]; bugs: BugView[]; /** The project's own names for things. */ names: string[][] };

const cache = new WeakMap<Store, Map<string, { version: string; index: SearchIndex }>>();

/** Reads the files like everything else does, and builds the index again only when what they say has changed. */
export async function getIndex(store: Store, slug: string): Promise<SearchIndex> {
  const [entries, tasks, bugs, { words: names }] = await Promise.all([readEntries(store, slug), listTasks(store, slug), listBugs(store, slug), getProject(store, slug)]);
  const version = fingerprint(JSON.stringify([entries.map(({ date, content }) => [date, content]), tasks, bugs, names]));

  const projects = cache.get(store) ?? new Map();
  cache.set(store, projects);
  const cached = projects.get(slug);
  if (cached?.version === version) return cached.index;
  const index = buildIndex({ entries, tasks, bugs, names });
  projects.set(slug, { version, index });
  return index;
}

function buildIndex({ entries, tasks, bugs, names }: Source): SearchIndex {
  const lexicon = buildLexicon([...names.map((words) => ({ words })), ...DEVELOPER_WORDS]);
  const passages = [...entries.flatMap(entryPassages), ...tasks.flatMap(taskPassages), ...bugs.flatMap(bugPassages)];
  // The texts are split into words here, so the engine only has to split at the spaces.
  const engine = new MiniSearch({ fields: ['text', 'lead'], tokenize: (tokens) => tokens.split(' '), processTerm: (token) => token });
  engine.addAll(passages.map(({ words, lead }, id) => ({ id, text: toTokens(words, lexicon), lead: toTokens(toWords(lead), lexicon) })));

  const spellings = new Map<string, number>();
  passages.forEach(({ words }) => words.forEach(({ text }) => spellings.set(text, (spellings.get(text) ?? 0) + 1)));
  return { documents: [...new Set(passages.map((passage) => passage.document))], passages, engine, lexicon, spellings };
}

/** The word forms of a text, and one marker for each related wording in it. */
function toTokens(words: Word[], lexicon: Lexicon): string {
  const terms = words.map((word) => word.term);
  return [...terms, ...terms.flatMap((_, i) => [...new Set(phrasesAt(lexicon, terms, i).map((phrase) => phrase.marker))])].join(' ');
}

const LIST_MARK = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/;
const BOLD_OPENING = /^\*\*(.+?)\*\*/;

function toPassage(document: SearchDocument, { section, text: markdown }: PlacedPassage): Passage {
  const body = markdown.replace(LIST_MARK, '');
  const text = plainText(body);
  return { document, section, text, words: toWords(text), lead: plainText(body.match(BOLD_OPENING)?.[1] ?? '') };
}

function entryPassages({ date, content }: JournalEntry): Passage[] {
  const document: SearchDocument = { kind: 'journal', id: date, date, task: null, bug: null };
  return placedPassages(content).map((passage) => toPassage(document, passage));
}

function taskPassages({ id, title, status, priority, created, updated, description, questions, subtasks, changelog }: TaskView): Passage[] {
  const document: SearchDocument = { kind: 'task', id, date: lastChanged(created, updated), task: { title, status, priority }, bug: null };
  return [
    ...openingPassages(document, title, description),
    ...questionPassages(document, questions),
    ...subtasks.map((subtask) => toPassage(document, { section: 'Subtasks', text: subtask.title })),
    ...changelogPassages(document, changelog),
  ];
}

function bugPassages({ id, title, status, severity, tags, created, updated, description, questions, changelog }: BugView): Passage[] {
  const document: SearchDocument = { kind: 'bug', id, date: lastChanged(created, updated), task: null, bug: { title, status, severity } };
  const tagged = tags.length ? [toPassage(document, { section: 'Tags', text: tags.join(', ') })] : [];
  return [...openingPassages(document, title, description), ...tagged, ...questionPassages(document, questions), ...changelogPassages(document, changelog)];
}

const lastChanged = (created: string, updated: string | null) => (updated ? localDate(new Date(updated)) : created);

/** A task's or a bug's title, which names what it is about, and its description. */
const openingPassages = (document: SearchDocument, title: string, description: string): Passage[] => [
  { ...toPassage(document, { section: null, text: title }), lead: title },
  ...placedPassages(description).map((passage) => toPassage(document, passage)),
];

/** What was asked with the options, or once answered with the answer alone: an option nobody chose would find a decision that went the other way. */
const questionPassages = (document: SearchDocument, questions: TaskView['questions']): Passage[] =>
  questions.map(({ text, options, answer }) => {
    const said = answer ? [answer.choice && options[answer.choice - 1], answer.text] : options;
    return toPassage(document, { section: 'Questions', text: [text, ...said].filter(Boolean).join(' ') });
  });

/** With their commits, so that a hash leads to what it was for. */
const changelogPassages = (document: SearchDocument, changelog: TaskView['changelog']): Passage[] =>
  changelog.map(({ text, commits }) => toPassage(document, { section: 'Changelog', text: [text, ...commits].join(' ') }));
