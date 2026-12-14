import { describe, expect, it } from 'vitest';
import { takePeriod } from './searchPeriod';

/** A Monday. */
const NOW = new Date(2026, 11, 14, 20);

const read = (query: string) => {
  const { period, rest } = takePeriod(query, NOW);
  return { days: period && `${period.from}..${period.to}`, rest: rest.trim() };
};

describe('takePeriod', () => {
  it.each([
    ['paypal november', '2026-11-01..2026-11-30', 'paypal'],
    ['paypal in november', '2026-11-01..2026-11-30', 'paypal'],
    ['january', '2026-01-01..2026-01-31', ''],
    ['paypal nov 2025', '2025-11-01..2025-11-30', 'paypal'],
    ['paypal yesterday', '2026-12-13..2026-12-13', 'paypal'],
    ['today', '2026-12-14..2026-12-14', ''],
    ['refund 3 dec', '2026-12-03..2026-12-03', 'refund'],
    ['refund on December 3rd', '2026-12-03..2026-12-03', 'refund'],
    ['refund dec 20', '2025-12-20..2025-12-20', 'refund'],
    ['2026-12-03', '2026-12-03..2026-12-03', ''],
    ['refund 2026-11', '2026-11-01..2026-11-30', 'refund'],
    ['last month paypal', '2026-11-01..2026-11-30', 'paypal'],
    ['the last 7 days', '2026-12-08..2026-12-14', ''],
    ['in may', '2026-05-01..2026-05-31', ''],
    ['may 5', '2026-05-05..2026-05-05', ''],
  ])('reads "%s"', (query, days, rest) => {
    expect(read(query)).toEqual({ days, rest });
  });

  it('gives a week seven days and puts last week right before this one', () => {
    const thisWeek = takePeriod('this week', NOW).period!;
    const lastWeek = takePeriod('last week', NOW).period!;
    const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;
    expect(days(thisWeek.from, thisWeek.to)).toBe(6);
    expect(days(lastWeek.to, thisWeek.from)).toBe(1);
  });

  it.each(['may fail', 'march', 'decide', 'a november-themed page', 'app-001', '2026-13'])('finds no period in "%s"', (query) => {
    expect(read(query)).toEqual({ days: null, rest: query });
  });
});
