import { describe, expect, it } from 'vitest';
import { RECIPE_NOW, recipeStore } from '../test/recipeProject';
import { daysAgo, localDate, weekOf } from '../utils/dates';
import type { JournalEntry } from './journal';
import { currentMemory } from './memories';
import { getOverview } from './overview';

const entry = (date: string, overview = `The work of ${date} in one sentence, long enough to stand alone.`): JournalEntry => ({
  project: 'devlog', date, quote: null, summary: null, summaryWanted: false, content: `## Overview\n\n${overview}\n\n## What Happened\n\n- Something.`, updated: null, updatedBy: null, revision: '',
});

/** Newest first, as the journal reads them. */
const journal = (...dates: string[]) => dates.sort().reverse().map((date) => entry(date));

const at = (date: string, hour: number) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`);

/** Where a week starts depends on the machine's region, so the days are counted from its own first day. */
const WEEK_START = weekOf(at('2026-12-14', 12)).from;
const dayBefore = (days: number) => localDate(daysAgo(days, at(WEEK_START, 12)));

describe('a memory on the first day of a week', () => {
  const lastWeek = journal(dayBefore(8), dayBefore(7), dayBefore(4), dayBefore(1), WEEK_START);

  it('tells the week before in one sentence a day, oldest first', () => {
    const memory = currentMemory(lastWeek, at(WEEK_START, 9));
    expect(memory?.title).toBe('Last week');
    expect(memory?.days.map(({ date }) => date)).toEqual([dayBefore(7), dayBefore(4), dayBefore(1)]);
    expect(memory?.days[0].text).toBe(`The work of ${dayBefore(7)} in one sentence, long enough to stand alone.`);
  });

  it('is there until the evening, and not on the other days', () => {
    expect(currentMemory(lastWeek, at(WEEK_START, 0))?.title).toBe('Last week');
    expect(currentMemory(lastWeek, at(WEEK_START, 17))?.title).toBe('Last week');
    expect(currentMemory(lastWeek, at(WEEK_START, 18))).toBeNull();
    for (const days of [-1, -2, -3, -4, -5, -6]) expect(currentMemory(lastWeek, at(dayBefore(days), 9))).toBeNull();
  });

  it('needs two days to look back at, and skips days without text', () => {
    expect(currentMemory(journal(dayBefore(3)), at(WEEK_START, 9))).toBeNull();
    const withBlank = [entry(dayBefore(2)), { ...entry(dayBefore(3)), content: '## Overview\n\n## Next Steps' }];
    expect(currentMemory(withBlank, at(WEEK_START, 9))).toBeNull();
  });
});

describe('a memory in the evening', () => {
  it('is the Overview of this day a month ago', () => {
    const memory = currentMemory([entry('2026-12-14'), entry('2026-11-14', 'Email got **its own place**.\n\nNone of it is live yet.')], at('2026-12-14', 20));
    expect(memory).toEqual({ title: 'A month ago today', days: [{ date: '2026-11-14', text: 'Email got **its own place**.\n\nNone of it is live yet.' }] });
  });

  it('is not there during the day', () => {
    const day = localDate(daysAgo(-1, at(WEEK_START, 12)));
    const monthAgo = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 2, Number(day.slice(8)));
    const entries = journal(localDate(monthAgo));
    expect(currentMemory(entries, at(day, 17))).toBeNull();
    expect(currentMemory(entries, at(day, 18))?.title).toBe('A month ago today');
  });

  it.each([
    [['2024-12-14', '2025-12-14', '2026-06-14'], '2 years ago today'],
    [['2024-03-01', '2025-12-14', '2026-06-14'], 'A year ago today'],
    [['2026-06-14', '2026-09-14', '2026-11-14'], '6 months ago today'],
    [['2026-09-14', '2026-11-14'], '3 months ago today'],
  ])('goes as far back as the journal does: %j', (dates, title) => {
    expect(currentMemory(journal(...dates), at('2026-12-14', 20))?.title).toBe(title);
  });

  it('is nothing when no such day was written, or the month had no such day', () => {
    expect(currentMemory([], at('2026-12-14', 20))).toBeNull();
    expect(currentMemory(journal('2026-11-13', '2026-12-14'), at('2026-12-14', 20))).toBeNull();
    // A month before March 30 would be February 30, which JavaScript turns into March 2.
    expect(currentMemory(journal('2026-03-02'), at('2026-03-30', 20))).toBeNull();
  });
});

it('is part of the project\'s overview when it is time for one', async () => {
  const store = await recipeStore();
  const memoryAt = async (now: Date) => (await getOverview(store, 'recipes', now)).memory;
  expect(await memoryAt(new Date(2026, 11, 18, 20))).toEqual({ title: 'A month ago today', days: [{ date: '2026-11-18', text: 'More about money.' }] });
  expect(await memoryAt(RECIPE_NOW)).toBeNull();
});
