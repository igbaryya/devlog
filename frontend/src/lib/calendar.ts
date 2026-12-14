import { toDay } from '@/lib/time';

/** A month as YYYY-MM. */
export type Month = string;

export const monthOf = (day: string): Month => day.slice(0, 7);

export function shiftMonth(month: Month, by: number): Month {
  const [year, index] = month.split('-').map(Number);
  return monthOf(toDay(new Date(year, index - 1 + by, 1)));
}

export const monthTitle = (month: Month) => new Date(`${month}-01T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

/** 0 is Sunday. Follows the browser's region; Monday when the browser can't tell. */
export function firstWeekday(locale = navigator.language): number {
  const info = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number } };
  return (info.getWeekInfo?.().firstDay ?? 1) % 7;
}

/** The month's days in rows of seven, with null where a neighbouring month's day would be. */
export function monthGrid(month: Month, weekStart: number): (string | null)[] {
  const [year, index] = month.split('-').map(Number);
  const leading = (new Date(year, index - 1, 1).getDay() - weekStart + 7) % 7;
  const days = new Date(year, index, 0).getDate();
  const cells = [...Array<null>(leading).fill(null), ...Array.from({ length: days }, (_, i) => toDay(new Date(year, index - 1, i + 1)))];
  return [...cells, ...Array<null>((7 - (cells.length % 7)) % 7).fill(null)];
}

/** "S", "M", … starting at the first day of the week. 2023-01-01 was a Sunday. */
export const weekdayInitials = (weekStart: number) =>
  Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + weekStart + i).toLocaleDateString('en-US', { weekday: 'narrow' }));
