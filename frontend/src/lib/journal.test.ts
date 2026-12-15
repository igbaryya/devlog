import { describe, expect, it } from 'vitest';
import { emailDraftUrl, sectionsOf, statusSections, statusTitle, toEmailText } from '@/lib/journal';

describe('the parts of an entry', () => {
  it('come in their own order, without empty ones, and keep smaller headings in their text', () => {
    expect(sectionsOf('Before any heading.\n\n## Overview\n\nA day.\n\n## Challenges\n\n## Next Steps\n\n### Soon\n\n- Ship')).toEqual([
      { heading: null, body: 'Before any heading.' },
      { heading: 'Overview', body: 'A day.' },
      { heading: 'Next Steps', body: '### Soon\n\n- Ship' },
    ]);
    expect(sectionsOf('')).toEqual([]);
  });

  it('open with the summary of a long day, which can also go alone', () => {
    const day = { summary: 'In short.', content: '## Overview\n\nA long day.' };
    const headings = (full: boolean, summary: string | null = day.summary) => statusSections({ ...day, summary }, full).map(({ heading }) => heading);
    expect(headings(true)).toEqual(['Summary', 'Overview']);
    expect(headings(false)).toEqual(['Summary']);
    expect(headings(false, null)).toEqual(['Overview']);
  });
});

describe('an entry as an email', () => {
  const textOf = (body: string) => toEmailText([{ heading: null, body }]);

  it('reads without Markdown\'s marks, and keeps its lines and bullets', () => {
    const sections = [
      { heading: 'What Happened', body: '- **Receipts, live.** They are *sent* as a `PDF`.\n* ~~Two~~ __three__ tests' },
      { heading: 'Next Steps', body: '1. First\n\n### Later' },
    ];
    expect(toEmailText(sections)).toBe('WHAT HAPPENED\n\n- Receipts, live. They are sent as a PDF.\n* Two three tests\n\nNEXT STEPS\n\n1. First\n\nLATER');
  });

  it('writes links out', () => {
    expect(textOf('See [the notes](https://example.com/a_b_c "Notes") and [https://example.com](https://example.com).')).toBe(
      'See the notes (https://example.com/a_b_c) and https://example.com.'
    );
  });

  it('leaves marks alone that aren\'t formatting', () => {
    const text = 'max_age and min_age, 2 * 3 * 4, C# and #12';
    expect(textOf(text)).toBe(text);
  });

  it('opens a draft with a subject that survives the link', () => {
    const url = new URL(emailDraftUrl(`Café & Co | ${statusTitle('2026-12-15')}`));
    expect(url.protocol).toBe('mailto:');
    expect(url.href).not.toContain('+');
    expect(url.searchParams.get('subject')).toBe('Café & Co | Daily status - Tuesday, December 15, 2026');
  });
});
