/** A stretch of a text: where it starts, and where it ends. */
export type Range = [start: number, end: number];

/** A piece of a passage. `hit` pieces are what the search found, so the portal can mark them without any HTML in the data. */
export interface TextPiece {
  text: string;
  hit: boolean;
}

const MAX_LENGTH = 260;
/** How much is kept in front of the first find, so it doesn't start the line. */
const LEAD_IN = 60;

/** The part of a passage around what was found, cut between words. */
export function clip(text: string, hits: Range[]): TextPiece[] {
  const ranges = merge(hits);
  const [start, end] = visibleRange(text, ranges[0]?.[0] ?? 0);
  const pieces: TextPiece[] = [];
  const add = (from: number, to: number, hit: boolean) => {
    if (to > from) pieces.push({ text: text.slice(from, to), hit });
  };

  let at = start;
  for (const [from, to] of ranges.filter(([from, to]) => from >= start && to <= end)) {
    add(at, from, false);
    add(from, to, true);
    at = to;
  }
  add(at, end, false);
  if (start > 0) pieces.unshift({ text: '…', hit: false });
  if (end < text.length) pieces.push({ text: '…', hit: false });
  return pieces;
}

/** In order, with overlapping finds as one. */
function merge(ranges: Range[]): Range[] {
  const merged: Range[] = [];
  for (const [start, end] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

function visibleRange(text: string, firstHit: number): Range {
  if (text.length <= MAX_LENGTH) return [0, text.length];
  const wanted = Math.min(firstHit - LEAD_IN, text.length - MAX_LENGTH);
  const start = wanted <= 0 ? 0 : text.indexOf(' ', wanted) + 1;
  const end = start + MAX_LENGTH >= text.length ? text.length : text.lastIndexOf(' ', start + MAX_LENGTH);
  return [start, end];
}
