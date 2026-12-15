import type { JournalEntry } from '@/lib/api';
import { formatDatedDay } from '@/lib/time';

/** What a day starts from when the developer writes it. The same sections agents use (backend services/journalText.ts). */
export const BLANK_ENTRY = ['Overview', 'What Happened', 'Challenges', 'Decisions & Discoveries', 'Next Steps'].map((title) => `## ${title}\n`).join('\n');

/** The text under a `## heading`, or null when the entry doesn't have it. */
export function sectionOf(content: string, heading: string): string | null {
  const lines = content.split('\n');
  const start = lines.findIndex((line) => line.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start === -1) return null;
  const length = lines.slice(start + 1).findIndex((line) => line.startsWith('## '));
  const body = lines.slice(start + 1, length === -1 ? undefined : start + 1 + length);
  return body.join('\n').trim() || null;
}

/** "4,278 words" */
export function wordCount(content: string): string {
  const words = content.split(/\s+/).filter(Boolean).length;
  return `${words.toLocaleString('en-US')} ${words === 1 ? 'word' : 'words'}`;
}

/** For reading: a heading with nothing under it yet is left out. */
export const withoutEmptySections = (content: string) => content.replace(/^## .*\n*(?=## |$(?![\s\S]))/gm, '').trim();

export type Section = { heading: string | null; body: string };

/** The parts of an entry in the order they are written, without empty ones. Text above the first `## heading` has none. */
export const sectionsOf = (content: string): Section[] =>
  content
    .split(/^(?=## )/m)
    .map((part) => ({ heading: part.match(/^## (.*)/)?.[1].trim() ?? null, body: part.replace(/^## .*/, '').trim() }))
    .filter(({ body }) => body);

/** A day to print or send: its summary when it has one, then the entry. With `full` false, the summary alone. */
export const statusSections = ({ summary, content }: Pick<JournalEntry, 'summary' | 'content'>, full: boolean): Section[] =>
  summary ? [{ heading: 'Summary', body: summary }, ...(full ? sectionsOf(content) : [])] : sectionsOf(content);

/** What a day is called where it is read outside DevLog. */
export const statusTitle = (date: string) => `Daily status - ${formatDatedDay(date)}`;

const LINK = /!?\[([^\]]*)\]\(([^)\s]*)[^)]*\)/g;
/** Around words, not inside one: the underscores of max_age stay, and so does the star of a list item. */
const EMPHASIS = /(?<![\p{L}\p{N}])(\*\*|__|~~|\*|_)(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}])/gu;

/** For a mail app that shows no formatting: lines and bullets stay, and a link is written out. */
export const toEmailText = (sections: Section[]) =>
  sections
    .map(({ heading, body }) => (heading ? `## ${heading}\n\n${body}` : body))
    .join('\n\n')
    .replace(/^#{1,6}\s+(.*)$/gm, (_, heading: string) => heading.toUpperCase())
    .replace(LINK, (_, text: string, url: string) => (text === url ? url : `${text} (${url})`))
    .replace(EMPHASIS, '$2')
    .replace(/`([^`\n]+)`/g, '$1');

/** Opens a new email in the developer's own mail app. A link like this can only carry plain text, so the message isn't in it. */
export const emailDraftUrl = (subject: string) => `mailto:?subject=${encodeURIComponent(subject)}`;
