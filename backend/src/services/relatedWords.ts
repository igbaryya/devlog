import { stem, toWords } from './searchText';

/** Wordings that mean the same, so looking for one of them finds the others. */
export interface RelatedWords {
  words: string[];
  /** Found by `words`, but not the other way round: an outage is found by "went down", while "went down" isn't about outages. */
  finds?: string[];
}

/** What developers call one thing by several names. A project adds its own names to these. */
export const DEVELOPER_WORDS: RelatedWords[] = [
  { words: ['login', 'log in', 'sign in', 'auth', 'authentication', 'authenticate'] },
  { words: ['logout', 'log out', 'sign out'] },
  { words: ['sign up', 'registration', 'register', 'create an account'], finds: ['onboarding', 'new account'] },
  { words: ['password', 'credentials', 'secret', 'API key'] },
  { words: ['permission', 'authorization', 'access control'], finds: ['access', 'role', 'allowed to'] },
  { words: ['security', 'vulnerability', 'exploit', 'hacker', 'attack', 'attacker', 'breach'], finds: ['leak'] },
  { words: ['deploy', 'release', 'rollout', 'roll out', 'go live'], finds: ['goes live', 'went live', 'gone live', 'is live', 'are live'] },
  { words: ['rollback', 'roll back', 'revert', 'undo'], finds: ['restore', 'put back', 'go back to', 'went back to'] },
  { words: ['outage', 'downtime', 'incident'], finds: ['crash', 'offline', 'unavailable', 'stopped working', 'is down', 'was down', 'were down', 'been down', 'went down'] },
  { words: ['crash', 'freeze'], finds: ['stopped working'] },
  { words: ['bug', 'defect', 'glitch'], finds: ['issue', 'error', 'broken', 'fault'] },
  { words: ['error', 'failure', 'exception'], finds: ['fail'] },
  { words: ['slow', 'lag', 'laggy', 'latency', 'performance', 'speed'], finds: ['fast', 'faster', 'took too long', 'takes too long'] },
  { words: ['CI', 'CI/CD', 'continuous integration', 'build server', 'build pipeline'], finds: ['pipeline'] },
  { words: ['staging', 'test environment', 'sandbox'] },
  { words: ['env', 'environment'] },
  { words: ['config', 'configuration', 'configure', 'settings', 'preferences'] },
  { words: ['migration', 'migrate'], finds: ['move', 'moving'] },
  { words: ['backup', 'back up', 'snapshot'] },
  { words: ['database', 'DB', 'Postgres', 'PostgreSQL', 'MySQL', 'MongoDB'] },
  { words: ['queue', 'worker', 'background job', 'background work'] },
  { words: ['cron', 'scheduled job', 'scheduled task'] },
  { words: ['monitoring', 'observability', 'telemetry'] },
  { words: ['analytics', 'statistics', 'stats', 'metrics'] },
  { words: ['backend', 'back end', 'server side'] },
  { words: ['frontend', 'front end', 'client side'] },
  { words: ['UI', 'user interface', 'interface'] },
  { words: ['repo', 'repository', 'codebase'] },
  { words: ['PR', 'pull request', 'merge request'] },
  { words: ['docs', 'documentation', 'manual', 'guide'] },
  { words: ['accessibility', 'a11y', 'screen reader'] },
  { words: ['translation', 'localization', 'i18n', 'l10n'], finds: ['language'] },
  { words: ['RTL', 'right to left'], finds: ['Hebrew', 'Arabic'] },
  { words: ['AI', 'artificial intelligence', 'LLM', 'language model'] },
  { words: ['mobile', 'phone', 'smartphone'], finds: ['iPhone', 'Android'] },
  { words: ['photo', 'picture', 'image'] },
  { words: ['email', 'mail', 'e-mail'] },
  { words: ['notification', 'push message'], finds: ['alert'] },
  { words: ['URL', 'link', 'web address'] },
  { words: ['payment', 'pay'] },
  { words: ['price', 'pricing', 'cost', 'fee', 'expense', 'cheap', 'cheaper'] },
  { words: ['refund', 'reimburse', 'money back'] },
  { words: ['invoice', 'receipt', 'bill', 'billing'] },
  { words: ['delivery', 'shipping', 'shipment'] },
  { words: ['customer', 'buyer', 'shopper'] },
  { words: ['employee', 'staff', 'coworker', 'team member'] },
  { words: ['delete', 'remove', 'erase'], finds: ['drop'] },
];

interface Phrase {
  wording: string;
  terms: string[];
  /** Stands for the whole group in the index. */
  marker: string;
  /** Looking for it finds the rest of its group. */
  asks: boolean;
}

/** Every wording by its first word, which is how a text is checked for them. */
export type Lexicon = Map<string, Phrase[]>;

export function buildLexicon(groups: RelatedWords[]): Lexicon {
  const lexicon: Lexicon = new Map();
  groups.forEach(({ words, finds = [] }, i) => {
    const add = (wording: string, asks: boolean) =>
      spellings(wording).forEach((terms) => {
        const phrase = { wording, terms, marker: `#${i}`, asks };
        lexicon.set(terms[0], [...(lexicon.get(terms[0]) ?? []), phrase]);
      });
    words.forEach((wording) => add(wording, true));
    finds.forEach((wording) => add(wording, false));
  });
  return lexicon;
}

/** As separate words and as one: "StarterKit", "starter kit" and "starter-kit" are the same name. */
function spellings(wording: string): string[][] {
  const words = toWords(wording.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2'));
  if (!words.length) return [];
  const apart = words.map((word) => word.term);
  return words.length === 1 ? [apart] : [apart, [stem(words.map((word) => word.text).join(''))]];
}

/** The wordings that begin at one word of a text. */
export const phrasesAt = (lexicon: Lexicon, terms: string[], at: number): Phrase[] =>
  (lexicon.get(terms[at]) ?? []).filter((phrase) => phrase.terms.every((term, i) => terms[at + i] === term));
