import { daysAgo, localDate } from '../utils/dates';

/** A stretch of days named in a search, such as "last week" or "november". Both ends count. */
export interface Period {
  from: string;
  to: string;
  /** The words that named it. */
  typed: string;
}

type Days = Pick<Period, 'from' | 'to'>;
type Rule = [pattern: RegExp, days: (match: RegExpMatchArray, now: Date) => Days | null];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
/** Months that are ordinary words too, so they need an "in" or a number to count as one. */
const AMBIGUOUS = /^(mar|march|may)$/i;
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?';
const LEAD_IN = '(?:(?:in|on|from|during|since) )?';

const pattern = (source: string) => new RegExp(`(?<![\\p{L}\\p{N}-])${source}(?![\\p{L}\\p{N}-])`, 'iu');

/** Tried in this order, so "3 november" is a day before "november" is a month. */
const RULES: Rule[] = [
  [pattern(`${LEAD_IN}(\\d{4}-\\d{2}-\\d{2})`), ([, day]) => (isDay(day) ? { from: day, to: day } : null)],
  [pattern(`${LEAD_IN}(\\d{4})-(\\d{2})`), ([, year, month]) => (Number(month) >= 1 && Number(month) <= 12 ? wholeMonth(Number(year), Number(month) - 1) : null)],
  [pattern('today'), (_match, now) => daysBack(0, 0, now)],
  [pattern('yesterday'), (_match, now) => daysBack(1, 1, now)],
  [pattern(`${LEAD_IN}(?:the )?(?:last|past) (\\d{1,3}) days`), ([, days], now) => daysBack(Number(days) - 1, 0, now)],
  [pattern(`${LEAD_IN}(this|last) (week|month|year)`), ([, which, unit], now) => calendarUnit(unit.toLowerCase(), which.toLowerCase() === 'last' ? 1 : 0, now)],
  [pattern(`${LEAD_IN}${MONTH} ${DAY}(?:,? (\\d{4}))?`), ([, month, day, year], now) => oneDay(month, day, year, now)],
  [pattern(`${LEAD_IN}${DAY}(?: of)? ${MONTH}(?:,? (\\d{4}))?`), ([, day, month, year], now) => oneDay(month, day, year, now)],
  [pattern(`${LEAD_IN}${MONTH} (\\d{4})`), ([, month, year]) => wholeMonth(Number(year), monthIndex(month))],
  [pattern(`${LEAD_IN}${MONTH}`), ([typed, month], now) => (AMBIGUOUS.test(typed) ? null : latestMonth(month, now))],
];

/** Takes the period out of a search, and leaves the words to look for. */
export function takePeriod(query: string, now = new Date()): { period: Period | null; rest: string } {
  for (const [rule, days] of RULES) {
    const match = query.match(rule);
    const found = match && days(match, now);
    if (match && found) return { period: { ...found, typed: match[0] }, rest: query.replace(match[0], ' ') };
  }
  return { period: null, rest: query };
}

const isDay = (day: string) => localDate(new Date(`${day}T00:00:00`)) === day;

const monthIndex = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase());

const daysBack = (from: number, to: number, now: Date): Days => ({ from: localDate(daysAgo(from, now)), to: localDate(daysAgo(to, now)) });

const wholeMonth = (year: number, month: number): Days => ({ from: localDate(new Date(year, month, 1)), to: localDate(new Date(year, month + 1, 0)) });

/** A journal looks back: "november" is the last one that has begun. */
const latestMonth = (name: string, now: Date) => wholeMonth(now.getFullYear() - (monthIndex(name) > now.getMonth() ? 1 : 0), monthIndex(name));

function oneDay(name: string, day: string, year: string | undefined, now: Date): Days | null {
  const inYear = (y: number) => new Date(y, monthIndex(name), Number(day));
  const date = inYear(year ? Number(year) : now.getFullYear() - (inYear(now.getFullYear()) > now ? 1 : 0));
  return date.getDate() === Number(day) ? { from: localDate(date), to: localDate(date) } : null;
}

function calendarUnit(unit: string, back: number, now: Date): Days {
  if (unit === 'year') return { from: `${now.getFullYear() - back}-01-01`, to: `${now.getFullYear() - back}-12-31` };
  if (unit === 'month') return wholeMonth(now.getFullYear(), now.getMonth() - back);
  const weekStart = daysAgo(((now.getDay() - firstWeekday() + 7) % 7) + back * 7, now);
  return { from: localDate(weekStart), to: localDate(daysAgo(-6, weekStart)) };
}

/** 0 is Sunday. Follows this machine's region; Monday when it can't tell. */
function firstWeekday(): number {
  const info = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number } };
  return (info.getWeekInfo?.().firstDay ?? 1) % 7;
}
