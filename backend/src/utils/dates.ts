const pad = (n: number) => String(n).padStart(2, '0');

/** The calendar day on this machine (not in UTC), as YYYY-MM-DD: a journal day is the developer's day. */
export function localDate(at: Date = new Date()): string {
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

/** Made once: building a formatter takes far longer than using it, and every entry read needs one. */
const LONG_DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

/** "December 14, 2026" */
export const longDate = (date: string): string => LONG_DATE.format(new Date(`${date}T00:00:00Z`));

/** Midnight on this machine, at the start of the day `at` is in. */
export const startOfDay = (at: Date = new Date()): Date => new Date(at.getFullYear(), at.getMonth(), at.getDate());

export function daysAgo(days: number, from: Date = new Date()): Date {
  const at = new Date(from);
  at.setDate(at.getDate() - days);
  return at;
}

/** The days of the calendar week that `at` is in, first and last. */
export function weekOf(at: Date): { from: string; to: string } {
  const start = daysAgo((at.getDay() - firstWeekday() + 7) % 7, at);
  return { from: localDate(start), to: localDate(daysAgo(-6, start)) };
}

/** 0 is Sunday. Follows this machine's region; Monday when it can't tell. */
function firstWeekday(): number {
  const info = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number } };
  return (info.getWeekInfo?.().firstDay ?? 1) % 7;
}
