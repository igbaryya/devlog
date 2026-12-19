import type { CheckIn, Overview } from '@/lib/api';

export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

const MORNING = 5;
const NOON = 12;
/** From here the overview asks how the day went, not what the plan is. */
const EVENING = 17;
const NIGHT = 22;

export function partOfDay(hour: number): PartOfDay {
  if (hour < MORNING || hour >= NIGHT) return 'night';
  if (hour < NOON) return 'morning';
  return hour < EVENING ? 'afternoon' : 'evening';
}

export const GREETING: Record<PartOfDay, string> = {
  morning: 'Good morning',
  afternoon: 'Good afternoon',
  evening: 'Good evening',
  night: 'Working late?',
};

export type Question = 'plan' | 'reflection';

/** Whether the developer said how the day went, in words or with a rating. */
export const lookedBack = (checkIn: CheckIn | null) => Boolean(checkIn?.reflection || checkIn?.satisfaction);

/** What to ask at this hour: the plan until the evening, then how the day went. Nothing that is answered already, and nothing before the morning. */
export function askedNow(hour: number, checkIn: CheckIn | null): Question | null {
  if (hour < MORNING) return null;
  if (hour >= EVENING) return lookedBack(checkIn) ? null : 'reflection';
  return checkIn?.plan ? null : 'plan';
}

/** The ratings the backend keeps (backend schemas/checkIns.ts), and what they say about a day. */
export const SATISFACTION = [
  { value: 1, label: 'Rough', day: 'A rough day' },
  { value: 2, label: 'Not great', day: 'Not a great day' },
  { value: 3, label: 'Okay', day: 'An okay day' },
  { value: 4, label: 'Good', day: 'A good day' },
  { value: 5, label: 'Great', day: 'A great day' },
];

export const satisfactionOf = (value: number | null) => SATISFACTION.find((step) => step.value === value) ?? null;

/** What a day gone by is called: how the developer said it went, or that they didn't. */
export function pastDayTitle(checkIn: CheckIn | null): string {
  if (lookedBack(checkIn)) return satisfactionOf(checkIn!.satisfaction)?.day ?? 'How the day went';
  return checkIn?.plan ? 'The day wasn’t closed' : 'No check-in that day';
}

/** The rating nearest to the average of the days that have one, or null when none has. */
export function averageSatisfaction(days: Overview['lastDays']) {
  const rated = days.flatMap(({ satisfaction }) => satisfaction ?? []);
  return rated.length ? satisfactionOf(Math.round(rated.reduce((sum, n) => sum + n, 0) / rated.length)) : null;
}
