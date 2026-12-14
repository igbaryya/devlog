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

/** For reading: a heading with nothing under it yet is left out. */
export const withoutEmptySections = (content: string) => content.replace(/^## .*\n*(?=## |$(?![\s\S]))/gm, '').trim();
