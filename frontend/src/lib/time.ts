/** "just now", "5m ago", "3h ago", then the day itself. */
export function timeAgo(date: string): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDateTime(date: string): string {
  return new Date(date).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

/** A calendar day (YYYY-MM-DD) as local midnight; `new Date(day)` alone would be midnight in UTC. */
export const fromDay = (day: string) => new Date(`${day}T00:00:00`);

export function toDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export const today = () => toDay(new Date());

/** The day `by` days after `day`, or before it when `by` is negative. */
export function shiftDay(day: string, by: number): string {
  const date = fromDay(day);
  date.setDate(date.getDate() + by);
  return toDay(date);
}

const thisYear = (day: string) => day.slice(0, 4) === today().slice(0, 4);

/** "Dec 14", with the year when it isn't this one. */
export function formatShortDay(day: string): string {
  return fromDay(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: thisYear(day) ? undefined : 'numeric' });
}

/** "December 14", with the year when it isn't this one. */
export function formatLongDay(day: string): string {
  return fromDay(day).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: thisYear(day) ? undefined : 'numeric' });
}

/** "Tuesday, December 15" */
export const formatFullDay = (day: string) => fromDay(day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/** "Tuesday, December 15, 2026": for what leaves DevLog, and is read in another year. */
export const formatDatedDay = (day: string) => fromDay(day).toLocaleDateString('en-US', { dateStyle: 'full' });

const CLOCK = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

/** The time as this machine's region tells it: "18:42", or "6:42" and "PM" apart. */
export function clockTime(at: number): { time: string; period: string | null } {
  const parts = CLOCK.formatToParts(at);
  const period = parts.find(({ type }) => type === 'dayPeriod')?.value ?? null;
  return { time: parts.filter(({ type }) => type !== 'dayPeriod').map(({ value }) => value).join('').trim(), period };
}

/** "Today", "Yesterday", or the weekday. */
export function dayName(day: string): string {
  if (day === today()) return 'Today';
  if (day === shiftDay(today(), -1)) return 'Yesterday';
  return fromDay(day).toLocaleDateString('en-US', { weekday: 'long' });
}
