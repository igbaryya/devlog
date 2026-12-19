import type { SearchInput } from '../schemas/search';
import type { Store } from '../storage/store';
import { localDate } from '../utils/dates';
import { phrasesAt, type Lexicon } from './relatedWords';
import { getIndex, type Passage, type SearchDocument, type SearchIndex } from './searchIndex';
import type { Period } from './searchPeriod';
import { readQuery, type QueryPart, type SearchQuery } from './searchQuery';
import { clip, type Range, type TextPiece } from './searchSnippet';
import type { Word } from './searchText';

/**
 * Search over a project's journal, tasks and bugs. Each part of the query is scored on its own with BM25, the usual keyword
 * ranking: a rare word says more than a common one, a word repeated in a passage adds less each time, and a long passage gets no
 * advantage. Then the parts come together, and a result that has all of them always goes before one that doesn't.
 */

/** How much a match counts next to the word itself. */
const RELATED_WEIGHT = 0.6;
const PREFIX_WEIGHT = 0.4;
/** The second passage of a day adds this share of its score, the third this share of that, and so on. */
const FURTHER_PASSAGES = 0.3;
/** A result from today scores this much higher, and half as much for every month it is older. */
const RECENCY_BOOST = 0.15;
const RECENCY_HALF_LIFE_DAYS = 30;

const MAX_RESULTS = 30;
/** Results that lack a word are a guess, so there are only a few of them. */
const MAX_INCOMPLETE = 10;
const MAX_WORDINGS = 4;
const MAX_PASSAGES = 3;

export interface SearchResult extends SearchDocument {
  passages: { section: string | null; pieces: TextPiece[] }[];
  /** Passages that match as well but aren't shown. */
  more: number;
  /** The words it doesn't have, when nothing has them all. */
  missing: string[];
}

export interface SearchResults {
  results: SearchResult[];
  counts: { journal: number; task: number; bug: number };
  period: Period | null;
  corrected: SearchQuery['corrected'];
  /** Other wordings that were found for a word. */
  related: { typed: string; found: string[] }[];
}

type Match = { passage: Passage; scores: Map<QueryPart, number> };
type Ranked = { document: SearchDocument; matches: Match[]; missing: QueryPart[]; tier: number; score: number };

export async function search(store: Store, slug: string, { q, kind }: SearchInput, now = new Date()): Promise<SearchResults> {
  const index = await getIndex(store, slug);
  const named = byId(index, q);
  // Next to the task or bug itself, only the places that mention it by its ID.
  const query = readQuery(named ? `"${named.id}"` : q, index, now);
  const ranked = query.parts.length ? rank(index, query, now) : inPeriod(index, query.period);
  const found = named ? [asWhole(index, named), ...ranked.filter(({ document }) => document !== named)] : ranked;

  const shown = found.filter(({ document }) => !kind || document.kind === kind).slice(0, MAX_RESULTS);
  const results = shown.map((result) => toResult(result, query.parts, index.lexicon));
  return {
    results: results.map(({ result }) => result),
    counts: { journal: countKind(found, 'journal'), task: countKind(found, 'task'), bug: countKind(found, 'bug') },
    period: query.period,
    corrected: query.corrected,
    related: describeRelated(query.parts, results.flatMap(({ wordings }) => wordings)),
  };
}

const countKind = (found: Ranked[], kind: SearchDocument['kind']) => found.filter(({ document }) => document.kind === kind).length;

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

/** The passages one part of the query is found in, with a score for each. */
function scorePart(part: QueryPart, { engine, passages }: SearchIndex): Map<number, number> {
  const terms = part.words.map((word) => word.term);
  const scores = new Map<number, number>();
  const add = (token: string, weigh: (passage: Passage) => number, prefix = false) =>
    engine.search(token, { prefix, weights: { prefix: PREFIX_WEIGHT, fuzzy: 0 } }).forEach(({ id, score }) => {
      const weighted = score * weigh(passages[id]);
      if (weighted > (scores.get(id) ?? 0)) scores.set(id, weighted);
    });

  if (part.exact) {
    add(longest(terms), (passage) => (wordsAt(passage.words, part.words, 'text').length ? 1 : 0));
    return scores;
  }
  if (terms.length === 1) add(terms[0], () => 1, part.prefix);
  part.markers.forEach((marker) => add(marker, (passage) => (terms.length > 1 && wordsAt(passage.words, part.words, 'term').length ? 1 : RELATED_WEIGHT)));
  return scores;
}

const longest = (terms: string[]) => terms.reduce((a, b) => (b.length > a.length ? b : a));

/** Where a run of words occurs in a text. */
const wordsAt = (words: Word[], run: Word[], by: 'text' | 'term'): number[] =>
  words.flatMap((_, at) => (run.every((word, i) => words[at + i]?.[by] === word[by]) ? [at] : []));

function rank(index: SearchIndex, { parts, period }: SearchQuery, now: Date): Ranked[] {
  const matches = new Map<number, Match>();
  parts.forEach((part) =>
    scorePart(part, index).forEach((score, id) => {
      const match = matches.get(id) ?? { passage: index.passages[id], scores: new Map() };
      matches.set(id, match);
      match.scores.set(part, score);
    })
  );
  const found = new Map<SearchDocument, Match[]>();
  matches.forEach((match) => found.set(match.passage.document, [...(found.get(match.passage.document) ?? []), match]));
  const ranked = [...found].filter(([document]) => isWithin(document, period)).map(([document, own]) => rankDocument(document, own, parts, now));

  ranked.sort((a, b) => a.tier - b.tier || b.score - a.score);
  const complete = ranked.filter(({ missing }) => !missing.length);
  return complete.length ? complete : ranked.slice(0, MAX_INCOMPLETE);
}

const isWithin = ({ date }: SearchDocument, period: Period | null) => !period || (date >= period.from && date <= period.to);

const total = ({ scores }: Match) => [...scores.values()].reduce((sum, score) => sum + score, 0);

/** Tier 0 has every part in one passage, tier 1 has them spread over the day, task or bug, and each missing part is one tier further down. */
function rankDocument(document: SearchDocument, found: Match[], parts: QueryPart[], now: Date): Ranked {
  const matches = found.sort((a, b) => b.scores.size - a.scores.size || total(b) - total(a));
  const missing = parts.filter((part) => !matches.some(({ scores }) => scores.has(part)));
  const together = matches[0].scores.size === parts.length;
  const score = matches.reduce((sum, match, i) => sum + total(match) * FURTHER_PASSAGES ** i, 0);
  return { document, matches, missing, tier: together ? 0 : 1 + missing.length, score: score * recency(document, now) };
}

function recency({ date }: SearchDocument, now: Date): number {
  const days = Math.max(0, (Date.parse(localDate(now)) - Date.parse(date)) / 86_400_000);
  return 1 + RECENCY_BOOST * 0.5 ** (days / RECENCY_HALF_LIFE_DAYS);
}

/** A day, task or bug that is a result as a whole, not for particular words in it: shown by its opening passage. */
const asWhole = ({ passages }: SearchIndex, document: SearchDocument): Ranked => ({
  document,
  matches: [{ passage: passages.find((passage) => passage.document === document)!, scores: new Map() }],
  missing: [],
  tier: 0,
  score: 0,
});

/** A period on its own: everything in it, newest first. */
function inPeriod(index: SearchIndex, period: Period | null): Ranked[] {
  const within = period ? index.documents.filter((document) => isWithin(document, period)) : [];
  return within.sort((a, b) => b.date.localeCompare(a.date)).map((document) => asWhole(index, document));
}

const TASK_ID = /^([a-z0-9-]{2,3})-0*(\d+)$/i;
const BUG_ID = /^bug_[a-z0-9-]+-\d+$/i;

/** The task or bug whose ID was typed. */
function byId({ documents }: SearchIndex, q: string): SearchDocument | undefined {
  const typed = q.trim();
  if (BUG_ID.test(typed)) return documents.find(({ kind, id }) => kind === 'bug' && id === typed.toLowerCase());
  const [, prefix, number] = typed.match(TASK_ID) ?? [];
  return number === undefined ? undefined : documents.find(({ kind, id }) => kind === 'task' && id === `${prefix.toUpperCase()}-${number.padStart(3, '0')}`);
}

// ---------------------------------------------------------------------------
// What is shown
// ---------------------------------------------------------------------------

type Found = { part: QueryPart; wording: string | null; range: Range };

function toResult({ document, matches, missing }: Ranked, parts: QueryPart[], lexicon: Lexicon): { result: SearchResult; wordings: Found[] } {
  const shown = choosePassages(matches, parts);
  const found = shown.map(({ passage }) => parts.flatMap((part) => occurrences(passage, part, lexicon)));
  return {
    result: {
      ...document,
      passages: shown.map(({ passage }, i) => ({ section: passage.section, pieces: clip(passage.text, found[i].map(({ range }) => range)) })),
      more: matches.length - shown.length,
      missing: missing.map((part) => part.typed),
    },
    wordings: found.flat(),
  };
}

/** The best passages, and before that one for each part of the query, so a result always shows why it is there. */
function choosePassages(matches: Match[], parts: QueryPart[]): Match[] {
  const best = parts.flatMap((part) => matches.filter(({ scores }) => scores.has(part)).sort((a, b) => b.scores.get(part)! - a.scores.get(part)!)[0] ?? []);
  const together = matches[0].scores.size === parts.length;
  return [...new Set(together ? matches : [...best, ...matches])].slice(0, MAX_PASSAGES);
}

/** Where a part of the query is found in a passage, and in which wording when it isn't the typed one. */
function occurrences({ words }: Passage, part: QueryPart, lexicon: Lexicon): Found[] {
  const toFound = (at: number, length: number, wording: string | null): Found => ({ part, wording, range: [words[at].start, words[at + length - 1].end] });
  if (part.exact || part.words.length > 1) {
    const own = wordsAt(words, part.words, part.exact ? 'text' : 'term').map((at) => toFound(at, part.words.length, null));
    if (part.exact) return own;
    return [...own, ...relatedOccurrences(words, part, lexicon, toFound)];
  }
  const { term } = part.words[0];
  const matches = (word: Word) => word.term === term || (part.prefix && word.term.startsWith(term));
  return [...words.flatMap((word, at) => (matches(word) ? [toFound(at, 1, null)] : [])), ...relatedOccurrences(words, part, lexicon, toFound)];
}

function relatedOccurrences(words: Word[], part: QueryPart, lexicon: Lexicon, toFound: (at: number, length: number, wording: string) => Found): Found[] {
  const terms = words.map((word) => word.term);
  const own = part.words.map((word) => word.term).join(' ');
  return terms.flatMap((_, at) =>
    phrasesAt(lexicon, terms, at)
      .filter((phrase) => part.markers.includes(phrase.marker) && phrase.terms.join(' ') !== own)
      .map((phrase) => toFound(at, phrase.terms.length, phrase.wording))
  );
}

/** The other wordings found for each part, the most frequent ones first. */
function describeRelated(parts: QueryPart[], found: Found[]): SearchResults['related'] {
  return parts.flatMap((part) => {
    const counts = new Map<string, number>();
    found.forEach(({ part: foundPart, wording }) => foundPart === part && wording && counts.set(wording, (counts.get(wording) ?? 0) + 1));
    const wordings = [...counts].sort((a, b) => b[1] - a[1]).map(([wording]) => wording);
    return wordings.length ? [{ typed: part.typed, found: wordings.slice(0, MAX_WORDINGS) }] : [];
  });
}
