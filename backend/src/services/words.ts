import type { AgentNames, SaveWordsInput } from '../schemas/projects';
import type { Store } from '../storage/store';
import { changeProject, toWordLists, type Project } from './projects';
import { toWords } from './searchText';

/**
 * A project's own names for things. The journal is written in plain English, so it says "the build server" where the
 * developer would look for Jenkins. Agents add the names they replaced, and the developer edits the list. A pair the developer took out
 * is remembered (`removed_words`), so an agent can't put it back.
 */

type Pair = [name: string, wording: string];

const keyOf = (text: string) => toWords(text).map((word) => word.term).join(' ');
const pairKey = ([name, wording]: Pair) => `${keyOf(name)}=${keyOf(wording)}`;

const toPairs = (words: string[][]): Pair[] => words.flatMap(([name, ...wordings]) => wordings.map((wording): Pair => [name, wording]));

/** One list for each name, in the order the names first come up, without repeats. */
function toLists(pairs: Pair[]): string[][] {
  const lists = new Map<string, Map<string, string>>();
  pairs.forEach(([name, wording]) => {
    const list = lists.get(keyOf(name)) ?? new Map([[keyOf(name), name]]);
    if (!list.has(keyOf(wording))) list.set(keyOf(wording), wording);
    lists.set(keyOf(name), list);
  });
  return [...lists.values()].map((list) => [...list.values()]).filter((list) => list.length > 1);
}

/** The pairs of `a` that aren't in `b`. */
function without(a: Pair[], b: Pair[]): Pair[] {
  const keys = new Set(b.map(pairKey));
  return a.filter((pair) => !keys.has(pairKey(pair)));
}

/** The developer's list replaces the one the edit started from. What an agent added since then stays. */
export const saveWords = (store: Store, slug: string, { words, baseWords }: SaveWordsInput): Promise<Project> =>
  changeProject(store, slug, ({ data, project }) => {
    const [mine, base] = [toPairs(words), toPairs(baseWords)];
    const next = [...mine, ...without(toPairs(project.words), base)];
    const removed = without([...toPairs(toWordLists(data.removed_words)), ...without(base, mine)], next);
    return { data: { ...data, removed_words: removed.length ? toLists(removed) : undefined }, project: { ...project, words: toLists(next) } };
  });

const ARTICLE = /^(?:the|an?) (?=\S)/i;

/** Adds the names an agent replaced in an entry it just wrote, and says why for each one it doesn't take. */
export async function learnWords(store: Store, slug: string, names: AgentNames, entry: string): Promise<{ namesRefused?: string[] }> {
  if (!names.length) return {};
  const pairs = names.map(({ name, writtenAs }): Pair => [name.replace(ARTICLE, ''), writtenAs.replace(ARTICLE, '')]);
  const refused: string[] = [];

  await changeProject(store, slug, ({ data, project }) => {
    const removed = new Set(toPairs(toWordLists(data.removed_words)).map(pairKey));
    const accepted = pairs.filter((pair) => {
      const reason = whyNot(pair, removed, entry);
      if (reason) refused.push(`${pair.join(' = ')}: ${reason}`);
      return !reason;
    });
    return { data, project: { ...project, words: toLists([...toPairs(project.words), ...accepted]) } };
  });
  return refused.length ? { namesRefused: refused } : {};
}

function whyNot([name, wording]: Pair, removed: Set<string>, entry: string): string | null {
  if (keyOf(name) === keyOf(wording)) return 'both are the same word';
  if (removed.has(pairKey([name, wording]))) return 'the developer took this one out';
  if (!` ${keyOf(entry)} `.includes(` ${keyOf(wording)} `)) return "the entry doesn't say that";
  return null;
}
