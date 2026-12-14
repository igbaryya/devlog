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

const thisYear = (day: string) => day.slice(0, 4) === today().slice(0, 4);

/** "Dec 14", with the year when it isn't this one. */
export function formatShortDay(day: string): string {
  return fromDay(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: thisYear(day) ? undefined : 'numeric' });
}

/** "December 14", with the year when it isn't this one. */
export function formatLongDay(day: string): string {
  return fromDay(day).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: thisYear(day) ? undefined : 'numeric' });
}

/** "Today", "Yesterday", or the weekday. */
export function dayName(day: string): string {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === today()) return 'Today';
  if (day === toDay(yesterday)) return 'Yesterday';
  return fromDay(day).toLocaleDateString('en-US', { weekday: 'long' });
}
