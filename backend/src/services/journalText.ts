import { fingerprint } from '../utils/hash';

/**
 * A journal entry as text. It is handled as a list of blocks (a heading, a paragraph, one list item, a code block), which is
 * the unit at which DevLog knows who wrote what and reconciles two people writing at once. Pure functions only.
 */

export const JOURNAL_SECTIONS = [
  { key: 'overview', heading: 'Overview' },
  { key: 'whatHappened', heading: 'What Happened' },
  { key: 'challenges', heading: 'Challenges' },
  { key: 'decisions', heading: 'Decisions & Discoveries' },
  { key: 'nextSteps', heading: 'Next Steps' },
] as const;

export type SectionKey = (typeof JOURNAL_SECTIONS)[number]['key'];
export type SectionTexts = Partial<Record<SectionKey, string>>;

interface Block {
  text: string;
  /** Follows the previous block without a blank line, as list items do. */
  tight: boolean;
}

const FENCE = /^\s*(```|~~~)/;
const LIST_ITEM = /^ ?([-*+]|\d+[.)])\s/;
const HEADING = /^#{1,6}\s/;
const SECTION_HEADING = /^## +(.+?)\s*$/;

/** Two blocks are the same text when they differ only in whitespace. */
export const blockKey = (text: string) => fingerprint(text.replace(/\s+/g, ' ').trim());

const isHeading = (block: Block) => HEADING.test(block.text);

export function toBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  let fenced = false;
  let afterBlank = true;

  for (const line of content.split('\n')) {
    const current = blocks.at(-1);
    if (!fenced && !line.trim()) {
      afterBlank = true;
      continue;
    }
    const startsBlock = !fenced && (afterBlank || LIST_ITEM.test(line) || HEADING.test(line) || HEADING.test(current?.text ?? ''));
    if (startsBlock || !current) blocks.push({ text: line, tight: !afterBlank });
    else current.text += `\n${line}`;

    if (FENCE.test(line)) fenced = !fenced;
    afterBlank = false;
  }
  return blocks;
}

const toText = (blocks: Block[]) => blocks.map((block, i) => separator(blocks[i - 1], block) + block.text).join('');

/** A paragraph moved up against another one needs its blank line back, or Markdown would join the two. */
function separator(previous: Block | undefined, block: Block): string {
  if (!previous) return '';
  return block.tight && (LIST_ITEM.test(block.text) || isHeading(previous)) ? '\n' : '\n\n';
}

const keysOf = (blocks: Block[]) => new Set(blocks.map((block) => blockKey(block.text)));

/** The text blocks of an entry, without its headings. */
export const passages = (content: string): string[] => toBlocks(content).filter((block) => !isHeading(block)).map((block) => block.text);

const sectionKeyOf = (text: string): SectionKey | undefined => {
  const heading = text.match(SECTION_HEADING)?.[1].toLowerCase();
  return JOURNAL_SECTIONS.find((section) => section.heading.toLowerCase() === heading)?.key;
};

export const renderSections = (texts: SectionTexts): string =>
  JOURNAL_SECTIONS.filter(({ key }) => texts[key] !== undefined)
    .map(({ key, heading }) => `## ${heading}\n\n${texts[key]!.trim()}`)
    .join('\n\n');

/** Replaces the body of each given section; sections not given, and any the developer added, stay as they are. */
export function replaceSections(content: string, texts: SectionTexts): string {
  const replaced = JOURNAL_SECTIONS.reduce((blocks, { key, heading }) => {
    const text = texts[key];
    if (text === undefined) return blocks;
    const body = toBlocks(text);
    const start = blocks.findIndex((block) => sectionKeyOf(block.text) === key);
    if (start === -1) return insertSection(blocks, key, [{ text: `## ${heading}`, tight: false }, ...body]);
    return [...blocks.slice(0, start + 1), ...body, ...blocks.slice(sectionEnd(blocks, start))];
  }, toBlocks(content));
  return toText(replaced);
}

function sectionEnd(blocks: Block[], start: number): number {
  const next = blocks.findIndex((block, i) => i > start && SECTION_HEADING.test(block.text));
  return next === -1 ? blocks.length : next;
}

/** A missing section goes before the first one that comes after it in the usual order. */
function insertSection(blocks: Block[], key: SectionKey, section: Block[]): Block[] {
  const order = JOURNAL_SECTIONS.map((s) => s.key);
  const later = order.slice(order.indexOf(key) + 1);
  const at = blocks.findIndex((block) => later.includes(sectionKeyOf(block.text) as SectionKey));
  return at === -1 ? [...blocks, ...section] : [...blocks.slice(0, at), ...section, ...blocks.slice(at)];
}

/**
 * Three-way merge for a save that raced another one: `mine` was written from `base` while the file became `theirs`.
 * Starts from mine, drops what they removed and I left alone, and adds what they wrote next to the text it followed. When
 * both reworded the same block, both versions stay: the developer can cut one, but can't get back a lost one.
 */
export function mergeEdits(base: string, mine: string, theirs: string): string {
  const baseKeys = keysOf(toBlocks(base));
  const theirBlocks = toBlocks(theirs);
  const theirKeys = keysOf(theirBlocks);
  const merged = toBlocks(mine).filter(({ text }) => !baseKeys.has(blockKey(text)) || theirKeys.has(blockKey(text)));

  theirBlocks.forEach((block, i) => {
    const key = blockKey(block.text);
    if (baseKeys.has(key) || keysOf(merged).has(key)) return;
    merged.splice(insertionPoint(merged, theirBlocks.slice(0, i)), 0, block);
  });
  return toText(merged);
}

/** Right after the nearest preceding block that is also in `merged`, or at the top. */
function insertionPoint(merged: Block[], preceding: Block[]): number {
  for (const { text } of [...preceding].reverse()) {
    const at = merged.findIndex((block) => blockKey(block.text) === blockKey(text));
    if (at !== -1) return at + 1;
  }
  return 0;
}

const EXCERPT_LENGTH = 180;

/** The entry's opening words as plain text, for lists. */
export function excerpt(content: string): string {
  const text = (passages(content)[0] ?? '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~>#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length <= EXCERPT_LENGTH ? text : `${text.slice(0, text.lastIndexOf(' ', EXCERPT_LENGTH))}…`;
}
