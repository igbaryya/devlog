import { daysAgo, localDate, weekOf } from '../utils/dates';
import type { JournalEntry } from './journal';
import { openingSentence, overviewText } from './journalText';

/** A look back at earlier work, in the journal's own words. */
export interface Memory {
  /** "Last week", "A month ago today". */
  title: string;
  /** Oldest first. The text is Markdown. */
  days: MemoryDay[];
}

interface MemoryDay {
  date: string;
  text: string;
}

const EVENING = 18;
/** How far back this day is remembered, besides whole years. */
const MONTHS_BACK = [6, 3, 1];
/** A week with fewer days than this has nothing to sum up. */
const WEEK_MIN_DAYS = 2;

/**
 * What there is to look back at now. A memory is only worth reading if it isn't always there, so there are two moments for
 * one: the first day of a week looks back at the week before, and every evening at the same day months or years ago.
 */
export function currentMemory(entries: JournalEntry[], now = new Date()): Memory | null {
  if (now.getHours() >= EVENING) return sameDayBefore(entries, now);
  return weekOf(now).from === localDate(now) ? lastWeek(entries, now) : null;
}

function lastWeek(entries: JournalEntry[], now: Date): Memory | null {
  const { from, to } = weekOf(daysAgo(7, now));
  const days = entries
    .filter(({ date }) => date >= from && date <= to)
    .map(({ date, content }) => ({ date, text: openingSentence(content) }))
    .filter(({ text }) => text)
    .reverse();
  return days.length >= WEEK_MIN_DAYS ? { title: 'Last week', days } : null;
}

/** The furthest one back wins: it is the one most likely forgotten. */
function sameDayBefore(entries: JournalEntry[], now: Date): Memory | null {
  for (const months of distances(entries, now)) {
    const date = monthsBefore(months, now);
    const entry = entries.find((e) => e.date === date);
    const text = entry && overviewText(entry.content);
    if (text) return { title: agoTitle(months), days: [{ date: entry.date, text }] };
  }
  return null;
}

/** In months, furthest first: every whole year the journal goes back, then the months. */
function distances(entries: JournalEntry[], now: Date): number[] {
  const firstYear = Number(entries.at(-1)?.date.slice(0, 4) ?? now.getFullYear());
  const years = Math.max(0, now.getFullYear() - firstYear);
  return [...Array.from({ length: years }, (_, i) => (years - i) * 12), ...MONTHS_BACK];
}

/** Null when that month has no such day: February has no 30th to remember. */
function monthsBefore(months: number, now: Date): string | null {
  const day = new Date(now.getFullYear(), now.getMonth() - months, now.getDate());
  return day.getDate() === now.getDate() ? localDate(day) : null;
}

function agoTitle(months: number): string {
  const [count, unit] = months % 12 ? [months, 'month'] : [months / 12, 'year'];
  return `${count === 1 ? `A ${unit}` : `${count} ${unit}s`} ago today`;
}
