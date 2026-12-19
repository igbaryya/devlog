import type { AgentJournalInput, SaveJournalInput } from '../schemas/journal';
import { parseDocument, renderDocument, type Metadata } from '../storage/frontmatter';
import { journalDir, journalFile } from '../storage/paths';
import type { Store } from '../storage/store';
import type { Actor } from '../utils/actor';
import { daysOfFiles, localDate, longDate } from '../utils/dates';
import { badRequest, conflict, notFound } from '../utils/errors';
import { fingerprint } from '../utils/hash';
import { blockKey, excerpt, JOURNAL_SECTIONS, mergeEdits, passages, renderSections, replaceSections, type SectionTexts } from './journalText';
import { getProject } from './projects';

/**
 * One entry per project per day: the date is the file name, so there is nowhere for a second one to go.
 *
 * Whose words are whose: the frontmatter keeps a fingerprint of every passage an agent wrote (`agent_passages`). A passage
 * that isn't in that list is the developer's, whether it was typed in the portal or in a text editor, and an agent's update has to keep it
 * word for word. A listed passage that is gone from the text was cut or reworded by the developer, so an agent can't put it back
 * (`removed_passages`).
 *
 * A day the developer flagged as too long has `summarize` in its frontmatter, and once an agent wrote it, the `summary` and the
 * revision of the text it sums up (`summary_of`). When the text moves on, the day asks for a summary again.
 */

export interface JournalEntry {
  project: string;
  date: string;
  /** A short line for the day, from the agent. Null for a day that has none. */
  quote: string | null;
  /** The whole day in short, from an agent. Null for a day that has none, which is most of them. */
  summary: string | null;
  /** The developer flagged the day, and there is no summary yet of the text as it is now. */
  summaryWanted: boolean;
  /** The text under the date title. */
  content: string;
  updated: string | null;
  updatedBy: string | null;
  revision: string;
}

export type AgentJournalEntry = JournalEntry & { developerWrote: string[] };

export type JournalSummary = Omit<JournalEntry, 'content' | 'revision'> & { excerpt: string };

type StoredEntry = { data: Metadata; entry: JournalEntry };

const keyList = (value: unknown) => new Set(Array.isArray(value) ? value.map(String) : []);

const title = (date: string) => `# ${longDate(date)}`;

async function readEntry(store: Store, slug: string, date: string): Promise<StoredEntry | null> {
  const file = journalFile(slug, date);
  const text = await store.read(file);
  if (text === null) return null;

  const { data, body } = parseDocument(text, file);
  const content = body.startsWith(title(date)) ? body.slice(title(date).length).trim() : body;
  const revision = fingerprint(content);
  return {
    data,
    entry: {
      project: slug,
      date,
      quote: data.quote ? String(data.quote) : null,
      summary: data.summary ? String(data.summary) : null,
      summaryWanted: data.summarize === true && !(data.summary && data.summary_of === revision),
      content,
      updated: data.updated ? String(data.updated) : null,
      updatedBy: data.updated_by ? String(data.updated_by) : null,
      revision,
    },
  };
}

async function storeEntry(store: Store, slug: string, date: string, data: Metadata, content: string): Promise<StoredEntry> {
  await store.write(journalFile(slug, date), renderDocument(data, `${title(date)}\n\n${content.trim()}`));
  return (await readEntry(store, slug, date))!;
}

const writeEntry = (store: Store, slug: string, date: string, data: Metadata, content: string, actor: Actor): Promise<StoredEntry> =>
  storeEntry(store, slug, date, { ...data, project: slug, date, type: 'daily-journal', updated: new Date().toISOString(), updated_by: actor.name }, content);

/** Every entry in full, newest first. */
export async function readEntries(store: Store, slug: string): Promise<JournalEntry[]> {
  await getProject(store, slug);
  const dates = await entryDates(store, slug);
  const entries = await Promise.all(dates.map((date) => readEntry(store, slug, date)));
  return entries.flatMap((stored) => (stored ? [stored.entry] : []));
}

export async function listEntries(store: Store, slug: string): Promise<JournalSummary[]> {
  const entries = await readEntries(store, slug);
  return entries.map(({ content, revision: _revision, ...summary }) => ({ ...summary, excerpt: excerpt(content) }));
}

/** Newest first. */
export const entryDates = async (store: Store, slug: string): Promise<string[]> => daysOfFiles(await store.list(journalDir(slug)));

async function requireEntry(store: Store, slug: string, date: string): Promise<StoredEntry> {
  await getProject(store, slug);
  const stored = await readEntry(store, slug, date);
  if (!stored) throw notFound(`A journal entry for ${date}`);
  return stored;
}

export const getEntry = async (store: Store, slug: string, date: string): Promise<JournalEntry> => (await requireEntry(store, slug, date)).entry;

/** The day's entry, or null when nothing was written that day. */
export async function findEntry(store: Store, slug: string, date: string): Promise<JournalEntry | null> {
  await getProject(store, slug);
  return (await readEntry(store, slug, date))?.entry ?? null;
}

/** The newest entry, or the newest before a given day. */
export async function latestEntry(store: Store, slug: string, before?: string): Promise<JournalEntry | null> {
  const date = (await entryDates(store, slug)).find((d) => !before || d < before);
  return date ? (await readEntry(store, slug, date))?.entry ?? null : null;
}

/** A save from the portal. When the entry changed since the edit began, the two are merged and nothing is lost. */
export async function saveEntry(store: Store, slug: string, date: string, input: SaveJournalInput, actor: Actor): Promise<JournalEntry> {
  await getProject(store, slug);
  return store.withLock(slug, async () => {
    const stored = await readEntry(store, slug, date);
    const current = stored?.entry.content ?? '';
    const base = input.baseContent.trim();
    const content = current === base || !stored ? input.content.trim() : mergeEdits(base, input.content, current);
    if (stored && content === current) return stored.entry;
    return (await writeEntry(store, slug, date, stored?.data ?? {}, content, actor)).entry;
  });
}

/**
 * Flags a day as too long, so agents write a summary of it, or takes the flag back together with the summary. The text stays as
 * it is either way, and so does who updated it last.
 */
export async function flagEntry(store: Store, slug: string, date: string, summarize: boolean): Promise<JournalEntry> {
  return store.withLock(slug, async () => {
    const { data, entry } = await requireEntry(store, slug, date);
    const flag = summarize ? { summarize } : { summarize: undefined, summary: undefined, summary_of: undefined };
    return (await storeEntry(store, slug, date, { ...data, ...flag }, entry.content)).entry;
  });
}

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------

/** The days that wait for an agent's summary, newest first. */
export async function daysWantingSummary(store: Store, slug: string): Promise<string[]> {
  return (await readEntries(store, slug)).filter((entry) => entry.summaryWanted).map((entry) => entry.date);
}

export async function getEntryForAgent(store: Store, slug: string, date: string): Promise<AgentJournalEntry | null> {
  await getProject(store, slug);
  const stored = await readEntry(store, slug, date);
  return stored ? withAuthorship(stored) : null;
}

/** Creates the day's entry, or updates the sections given. Never a second entry, never over the developer's words. */
export async function writeEntryAsAgent(store: Store, slug: string, input: AgentJournalInput, actor: Actor): Promise<{ created: boolean; entry: AgentJournalEntry }> {
  const { date = localDate(), revision, quote, summary, ...sections } = input;
  if (date > localDate()) throw badRequest(`${date} hasn't happened yet: today is ${localDate()}`);
  await getProject(store, slug);

  return store.withLock(slug, async () => {
    const stored = await readEntry(store, slug, date);
    const content = stored ? updatedContent(stored, sections, revision) : newContent(date, sections, quote);
    const data = { ...stored?.data, quote: quote ?? stored?.entry.quote, ...summaryOf(content, summary), ...authorship(stored, content) };
    return { created: !stored, entry: withAuthorship(await writeEntry(store, slug, date, data, content, actor)) };
  });
}

const summaryOf = (content: string, summary: string | undefined): Metadata => (summary ? { summarize: true, summary, summary_of: fingerprint(content.trim()) } : {});

function newContent(date: string, sections: SectionTexts, quote: string | undefined): string {
  const missing = [...JOURNAL_SECTIONS.filter(({ key }) => !sections[key]).map(({ key }) => key), ...(quote ? [] : ['quote'])];
  if (missing.length) throw badRequest(`There is no entry for ${date} yet, and a new one needs every section and a quote. Missing: ${missing.join(', ')}`);
  return renderSections(sections);
}

function updatedContent(stored: StoredEntry, sections: SectionTexts, revision: string | undefined): string {
  const { date, content, revision: current } = stored.entry;
  if (!revision) throw conflict(`${date} already has an entry. Read it with get_journal, then send the sections you want to change with its revision`);
  if (revision !== current) throw conflict(`The entry for ${date} changed since you read it. Read it again with get_journal and work the new text in`);

  const next = replaceSections(content, sections);
  assertKeepsDeveloperText(stored, next);
  return next;
}

function assertKeepsDeveloperText(stored: StoredEntry, next: string) {
  const nextPassages = passages(next);
  const nextKeys = new Set(nextPassages.map(blockKey));
  const lost = developerPassages(stored).filter((text) => !nextKeys.has(blockKey(text)));
  if (lost.length) throw conflict(`The developer wrote this, so keep it word for word in the section it is in:\n${quote(lost)}`);

  const removed = removedKeys(stored);
  const restored = nextPassages.filter((text) => removed.has(blockKey(text)));
  if (restored.length) throw conflict(`The developer cut or reworded this, so leave it out:\n${quote(restored)}`);
}

const quote = (texts: string[]) => texts.map((text) => `"""\n${text}\n"""`).join('\n');

function developerPassages({ data, entry }: StoredEntry): string[] {
  const agentKeys = keyList(data.agent_passages);
  return passages(entry.content).filter((text) => !agentKeys.has(blockKey(text)));
}

/** What the developer took out and hasn't put back. */
function removedKeys({ data, entry }: StoredEntry): Set<string> {
  const present = new Set(passages(entry.content).map(blockKey));
  const known = [...keyList(data.removed_passages), ...keyList(data.agent_passages)];
  return new Set(known.filter((key) => !present.has(key)));
}

/** Who wrote what after an agent's write: everything in it that wasn't the developer's is the agent's. */
function authorship(stored: StoredEntry | null, content: string): Metadata {
  const developerKeys = new Set(stored ? developerPassages(stored).map(blockKey) : []);
  const agentKeys = passages(content).map(blockKey).filter((key) => !developerKeys.has(key));
  const removed = stored ? [...removedKeys(stored)] : [];
  return { agent_passages: [...new Set(agentKeys)], removed_passages: removed.length ? removed : undefined };
}

const withAuthorship = (stored: StoredEntry): AgentJournalEntry => ({ ...stored.entry, developerWrote: developerPassages(stored) });
