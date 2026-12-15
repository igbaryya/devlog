import { describe, expect, it } from 'vitest';
import { emailDraftUrl, toEmailText } from '@/lib/journal';

describe('an entry as an email', () => {
  it('reads without Markdown\'s marks, and keeps its lines and bullets', () => {
    const entry = '## What Happened\n\n- **Receipts, live.** They are *sent* as a `PDF`.\n* ~~Two~~ __three__ tests\n\n1. First\n\n### Later';
    expect(toEmailText(entry)).toBe('WHAT HAPPENED\n\n- Receipts, live. They are sent as a PDF.\n* Two three tests\n\n1. First\n\nLATER');
  });

  it('writes links out', () => {
    expect(toEmailText('See [the notes](https://example.com/a_b_c "Notes") and [https://example.com](https://example.com).')).toBe(
      'See the notes (https://example.com/a_b_c) and https://example.com.'
    );
  });

  it('leaves marks alone that aren\'t formatting', () => {
    const text = 'max_age and min_age, 2 * 3 * 4, C# and #12';
    expect(toEmailText(text)).toBe(text);
  });

  it('survives the trip through a mail link', () => {
    const url = new URL(emailDraftUrl('Café & Co, 100%', 'One + two?\n\n- عربي #3'));
    expect(url.protocol).toBe('mailto:');
    expect(url.href).not.toContain('+');
    expect(url.searchParams.get('subject')).toBe('Café & Co, 100%');
    expect(url.searchParams.get('body')).toBe('One + two?\r\n\r\n- عربي #3');
  });
});
