import { phrasesAt, type Lexicon } from './relatedWords';
import type { SearchIndex } from './searchIndex';
import { takePeriod, type Period } from './searchPeriod';
import { toWords, typoDistance, type Word } from './searchText';

/** One thing to look for: a word, or a phrase that has related wordings. */
export interface QueryPart {
  typed: string;
  words: Word[];
  /** The related wordings to find as well. */
  markers: string[];
  /** In quotes: find it as it is written. */
  exact: boolean;
  /** Find longer words that begin with it too. */
  prefix: boolean;
}

export interface SearchQuery {
  parts: QueryPart[];
  period: Period | null;
  corrected: { typed: string; used: string }[];
}

const QUOTED = /["“”]([^"“”]+)["“”]/g;

/** Words that say nothing about the topic. */
const FILLER = new Set(
  ('a about all am an and any are as at be been but by can could did do does for from had has have how i if in into is it its me my of on or our should so ' +
    'that the their them then there these they this to us was we were what when where which who why will with would you your').split(' ')
);

export function readQuery(query: string, index: SearchIndex, now?: Date): SearchQuery {
  const quoted = [...query.matchAll(QUOTED)].map((match) => match[1].trim()).filter((text) => toWords(text).length);
  const { period, rest } = takePeriod(query.replace(QUOTED, ' '), now);
  const corrected: SearchQuery['corrected'] = [];

  const words = toWords(rest).map((word) => {
    const used = correct(word, index);
    if (used) corrected.push({ typed: word.text, used });
    return used ? toWords(used)[0] : word;
  });
  const exact = quoted.map((typed): QueryPart => ({ typed, words: toWords(typed), markers: [], exact: true, prefix: false }));
  return { parts: [...exact, ...toParts(words, index, exact.length > 0)], period, corrected };
}

/** The longest phrase with related wordings counts as one part; every other word is a part of its own. */
function toParts(words: Word[], { lexicon, engine }: SearchIndex, hasExact: boolean): QueryPart[] {
  const terms = words.map((word) => word.term);
  const parts: QueryPart[] = [];
  for (let at = 0; at < words.length; at += parts.at(-1)!.words.length) {
    const phrases = phrasesAt(lexicon, terms, at).filter((phrase) => phrase.asks);
    const length = Math.max(1, ...phrases.map((phrase) => phrase.terms.length));
    const markers = phrases.filter((phrase) => phrase.terms.length === length).map((phrase) => phrase.marker);
    const own = words.slice(at, at + length);
    const prefix = length === 1 && isBeginning(terms[at], engine);
    parts.push({ typed: own.map((word) => word.text).join(' '), words: own, markers: [...new Set(markers)], exact: false, prefix });
  }
  const telling = parts.filter((part) => part.words.length > 1 || part.markers.length || !FILLER.has(part.words[0].text));
  return telling.length || hasExact ? telling : parts;
}

const LONG_ENOUGH = 4;

/** A short word that the project uses is complete: "app" shouldn't find "appears". Otherwise it may be half typed. */
const isBeginning = (term: string, engine: SearchIndex['engine']) => term.length >= LONG_ENOUGH || (term.length > 1 && !engine.search(term).length);

/**
 * The spelling that was probably meant, or null when the word is fine or nothing comes close. A word is fine when the
 * project uses it or the beginning of it, or when it has related wordings.
 */
function correct({ text, term }: Word, { spellings, lexicon, engine }: SearchIndex): string | null {
  if (/\p{N}/u.test(text) || FILLER.has(text) || isKnown(term, lexicon, engine)) return null;

  const candidates = [...spellings, ...singleWords(lexicon)].flatMap(([spelling, count]) => {
    const distance = typoDistance(text, spelling);
    return distance === null ? [] : [{ spelling, count, distance }];
  });
  return candidates.sort((a, b) => a.distance - b.distance || b.count - a.count)[0]?.spelling ?? null;
}

const isKnown = (term: string, lexicon: Lexicon, engine: SearchIndex['engine']) => lexicon.has(term) || engine.search(term, { prefix: true }).length > 0;

/** The related wordings of one word, for a typo in one the project itself never uses. */
const singleWords = (lexicon: Lexicon): [string, number][] =>
  [...lexicon.values()].flat().filter((phrase) => phrase.terms.length === 1).flatMap(({ wording }) => {
    const words = toWords(wording);
    return words.length === 1 ? [[words[0].text, 0] as [string, number]] : [];
  });
