/**
 * Words as search sees them: split out of a text, and reduced to the form that "release", "released" and "releases"
 * share. Pure functions only.
 */

export interface Word {
  /** Lower case, without accents. */
  text: string;
  /** What the index holds: the word without its ending. */
  term: string;
  start: number;
  end: number;
}

const WORD = /[\p{L}\p{M}\p{N}]+(?:['’]\p{L}+)*/gu;
const POSSESSIVE = /['’]s$/;

const normalize = (word: string) => word.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(POSSESSIVE, '').replace(/['’]/g, '');

export const toWords = (text: string): Word[] =>
  [...text.matchAll(WORD)].map((match) => {
    const word = normalize(match[0]);
    return { text: word, term: stem(word), start: match.index, end: match.index + match[0].length };
  });

// ---------------------------------------------------------------------------
// Word forms
// ---------------------------------------------------------------------------

/** Forms no ending rule gets right. */
const IRREGULAR: Record<string, string> = {
  built: 'build', broke: 'broken', chose: 'choose', chosen: 'choose', found: 'find', gave: 'give', given: 'give', kept: 'keep',
  lost: 'lose', made: 'make', paid: 'pay', ran: 'run', sent: 'send', taken: 'take', took: 'take', wrote: 'write', written: 'write',
  agreed: 'agree', settings: 'setting',
};
/** Words that only look like they have an ending. */
const WHOLE = new Set(['embed', 'evening', 'marketing', 'morning', 'news', 'production', 'setting']);

const VOWEL = /[aeiouy]/;
const LATIN = /^[a-z]+$/;
const MIN_STEM = 3;
const MIN_ROOT = 4;
/** mak-ing, cod-ed: what is left when the ending took the word's own e along. */
const LOST_E = /^[^aeiou][aeiouy][^aeiouwxy]$/;

/**
 * A light stemmer: the plural, -ed and -ing rules of Porter's algorithm and the noun endings that change nothing about the topic
 * (payment stays, deployment becomes deploy). It leaves -er, -ly and the like alone, because they change what a word is
 * about: a server isn't a serve.
 */
export function stem(word: string): string {
  const known = stems.get(word);
  if (known !== undefined) return known;
  const term = toStem(word);
  stems.set(word, term);
  return term;
}

/** A journal says the same few thousand words over and over. */
const stems = new Map<string, string>();

function toStem(word: string): string {
  const form = IRREGULAR[word] ?? word;
  if (form.length <= MIN_STEM || WHOLE.has(form) || !LATIN.test(form)) return form;
  return withoutFinalVowel(withoutNounEnding(withoutInflection(withoutPlural(form))));
}

function withoutPlural(word: string): string {
  if (/(ss|x|ch|sh)es$/.test(word)) return word.slice(0, -2);
  if (/[^aeiou]ies$/.test(word) && word.length > 4) return `${word.slice(0, -3)}y`;
  return /[^sui]s$/.test(word) ? word.slice(0, -1) : word;
}

function withoutInflection(word: string): string {
  if (/[^aeiou]ied$/.test(word) && word.length > 4) return `${word.slice(0, -3)}y`;
  const root = word.match(/^(.*[^e])(?:ed|ing)$/)?.[1];
  if (!root || !VOWEL.test(root)) return word;
  if (root.length < MIN_STEM || LOST_E.test(root)) return `${root}e`;
  // stopped → stop, but called → call and added → add.
  if (root.length > MIN_STEM && /([^aeioulsz])\1$/.test(root)) return root.slice(0, -1);
  // migrated → migrate, so that it meets migration below.
  return /[^aeiou]at$/.test(root) ? `${root}e` : root;
}

/** In this order: implementation → implement → imple, which is also where implement ends up. */
const NOUN_ENDINGS: [RegExp, string][] = [
  [/ifications?$/, 'ify'],
  [/([^e])ations?$/, '$1'],
  [/([^aeiou])ate$/, '$1'],
  [/([st])ions?$/, '$1'],
  [/ments?$/, ''],
];

const withoutNounEnding = (word: string) =>
  NOUN_ENDINGS.reduce((current, [ending, replacement]) => {
    const root = current.replace(ending, replacement);
    return root.length >= MIN_ROOT ? root : current;
  }, word);

/** In a four-letter word the e matters: a site isn't a sit. */
const withoutFinalVowel = (word: string) => (word.length > MIN_ROOT ? word.replace(/([^aeiou])y$/, '$1i').replace(/e$/, '') : word);

// ---------------------------------------------------------------------------
// Spelling
// ---------------------------------------------------------------------------

/** How many letters may be off before it counts as another word. */
export const allowedTypos = (word: string) => (word.length < 4 ? 0 : word.length < 8 ? 1 : 2);

const letters = (word: string) => [...word].sort().join('');

/** With one letter replaced, a short word is usually another word (hiring, hiding), not a typo. */
const isOtherWord = (typed: string, word: string) => typed.length < 7 && typed.length === word.length && letters(typed) !== letters(word);

/** How far `typed` is from a word it could be a typo of, or null when it is too far. */
export function typoDistance(typed: string, word: string): number | null {
  const allowed = allowedTypos(typed);
  if (Math.abs(typed.length - word.length) > allowed || isOtherWord(typed, word)) return null;
  const distance = editDistance(typed, word);
  return distance <= allowed ? distance : null;
}

/**
 * Damerau–Levenshtein distance: the fewest letters to add, drop, replace or swap with their neighbour to get from one
 * word to the other. Each row is the distance from one more letter of `a` to every beginning of `b`, so it takes
 * a.length × b.length steps; a swap looks two rows back.
 */
export function editDistance(a: string, b: string): number {
  let beforeLast: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const replaced = last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      const swapped = a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? beforeLast[j - 2] + 1 : Infinity;
      row.push(Math.min(last[j] + 1, row[j - 1] + 1, replaced, swapped));
    }
    [beforeLast, last] = [last, row];
  }
  return last[b.length];
}
