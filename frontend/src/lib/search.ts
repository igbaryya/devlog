import type { SearchPeriod, SearchResult, TextPiece } from '@/lib/api';
import { formatLongDay, formatShortDay } from '@/lib/time';

/** "November 11", or "Nov 1 – Nov 30". */
export const periodLabel = ({ from, to }: SearchPeriod) => (from === to ? formatLongDay(from) : `${formatShortDay(from)} – ${formatShortDay(to)}`);

/** The search without the words that named a period. */
export const withoutPeriod = (query: string, { typed }: SearchPeriod) => query.replace(typed, ' ').replace(/\s+/g, ' ').trim();

export const passageText = (pieces: TextPiece[]) => pieces.map((piece) => piece.text).join('');

/** The title of a task or a bug, or null for a day of the journal. */
export const titleOf = ({ task, bug }: SearchResult) => (task ?? bug)?.title ?? null;

/** A task's or bug's title with what was found in it marked, and its other passages. Both are the same list for a day, which has no title. */
export function splitTitle(result: SearchResult) {
  const { passages } = result;
  const named = titleOf(result);
  const title = named === null ? undefined : passages.find(({ section, pieces }) => section === null && passageText(pieces) === named);
  return { title: title?.pieces ?? null, passages: passages.filter((passage) => passage !== title) };
}

const comparable = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Which of the texts on a page holds a passage. Compares letters and numbers only, since the page has no Markdown and the passage may be cut. */
export function findPassage(texts: string[], passage: string): number {
  const wanted = comparable(passage);
  return wanted ? texts.findIndex((text) => comparable(text).includes(wanted)) : -1;
}
