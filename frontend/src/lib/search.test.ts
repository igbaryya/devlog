import { describe, expect, it } from 'vitest';
import type { SearchResult } from '@/lib/api';
import { findPassage, splitTitle, withoutPeriod } from '@/lib/search';
import { formatWords, parseWords } from '@/lib/words';

describe('search', () => {
  it('takes a period out of the search', () => {
    expect(withoutPeriod('paypal in november refund', { from: '', to: '', typed: 'in november' })).toBe('paypal refund');
  });

  it('finds the paragraph a passage is from, without its Markdown and even when it is cut', () => {
    const page = ['Overview', 'A calm day.', 'Moving the build server. It runs on the old laptop, with “care”.'];
    expect(findPassage(page, '…the build server. It runs on the old laptop, with "care"…')).toBe(2);
    expect(findPassage(page, 'Gone since.')).toBe(-1);
    expect(findPassage(page, '…')).toBe(-1);
  });

  it('shows a title that was found once, as the title', () => {
    const title = { section: null, pieces: [{ text: 'Move the ', hit: false }, { text: 'server', hit: true }] };
    const other = { section: 'Subtasks', pieces: [{ text: 'Stop the old server', hit: false }] };
    const result = { kind: 'task', id: 'A', date: '', task: { title: 'Move the server', status: 'todo', priority: 'low' }, bug: null, passages: [title, other], more: 0, missing: [] } as SearchResult;
    expect(splitTitle(result)).toEqual({ title: title.pieces, passages: [other] });
    expect(splitTitle({ ...result, kind: 'bug', task: null, bug: { title: 'Move the server', status: 'open', severity: 'high' } })).toEqual({ title: title.pieces, passages: [other] });
    expect(splitTitle({ ...result, task: null })).toEqual({ title: null, passages: [title, other] });
  });
});

describe('names for the same thing', () => {
  it('are written one group on each line', () => {
    const words = [['Jenkins', 'build server', 'build machine'], ['Egoz', 'AI service']];
    expect(formatWords(words)).toBe('Jenkins = build server, build machine\nEgoz = AI service');
    expect(parseWords(`${formatWords(words)}\n\n`)).toEqual(words);
  });

  it.each(['Jenkins', 'Jenkins =', '= build server', 'a = b = c'])('says which line to fix: "%s"', (line) => {
    expect(() => parseWords(`Egoz = AI service\n${line}`)).toThrow(line);
  });
});
