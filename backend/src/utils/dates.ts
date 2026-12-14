const pad = (n: number) => String(n).padStart(2, '0');

/** The calendar day on this machine (not in UTC), as YYYY-MM-DD: a journal day is the developer's day. */
export function localDate(at: Date = new Date()): string {
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

/** "December 14, 2026" */
export function longDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' });
}

export function daysAgo(days: number, from: Date = new Date()): Date {
  const at = new Date(from);
  at.setDate(at.getDate() - days);
  return at;
}
