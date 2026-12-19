import { satisfactionSchema, type SaveCheckInInput } from '../schemas/checkIns';
import { parseDocument, renderDocument, type Metadata } from '../storage/frontmatter';
import { checkInDir, checkInFile } from '../storage/paths';
import type { Store } from '../storage/store';
import { daysAgo, daysOfFiles, localDate, longDate } from '../utils/dates';
import { sectionBody } from './journalText';
import { getProject } from './projects';

/**
 * The developer's own word on a day, kept apart from the journal agents write: in the morning what they mean to do, in the
 * evening how it went and how satisfied they are. Only the portal writes it; agents read it in get_context.
 */
export interface CheckIn {
  project: string;
  date: string;
  /** Markdown. Null until the developer writes one. */
  plan: string | null;
  /** How the day went, in their words. Markdown. */
  reflection: string | null;
  /** 1 (a rough day) to 5 (a great one). */
  satisfaction: number | null;
  updated: string | null;
}

type StoredCheckIn = { data: Metadata; checkIn: CheckIn };

const PLAN = 'Plan';
const REFLECTION = 'How It Went';

async function readCheckIn(store: Store, slug: string, date: string): Promise<StoredCheckIn | null> {
  const file = checkInFile(slug, date);
  const text = await store.read(file);
  if (text === null) return null;

  const { data, body } = parseDocument(text, file);
  return {
    data,
    checkIn: {
      project: slug,
      date,
      plan: sectionBody(body, PLAN),
      reflection: sectionBody(body, REFLECTION),
      satisfaction: satisfactionSchema.safeParse(data.satisfaction).data ?? null,
      updated: data.updated ? String(data.updated) : null,
    },
  };
}

const renderBody = (date: string, { plan, reflection }: Pick<CheckIn, 'plan' | 'reflection'>) =>
  [`# ${longDate(date)}`, ...(plan ? [`## ${PLAN}`, plan] : []), ...(reflection ? [`## ${REFLECTION}`, reflection] : [])].join('\n\n');

export async function getCheckIn(store: Store, slug: string, date: string): Promise<CheckIn | null> {
  await getProject(store, slug);
  return (await readCheckIn(store, slug, date))?.checkIn ?? null;
}

/** Changes the fields given and keeps the rest, along with whatever was added to the frontmatter by hand. */
export async function saveCheckIn(store: Store, slug: string, date: string, input: SaveCheckInInput): Promise<CheckIn> {
  await getProject(store, slug);
  return store.withLock(slug, async () => {
    const stored = await readCheckIn(store, slug, date);
    const plan = input.plan ?? stored?.checkIn.plan ?? null;
    const reflection = input.reflection ?? stored?.checkIn.reflection ?? null;
    const satisfaction = input.satisfaction === undefined ? stored?.checkIn.satisfaction : input.satisfaction;

    const metadata = { ...stored?.data, project: slug, date, type: 'check-in', satisfaction, updated: new Date().toISOString() };
    await store.write(checkInFile(slug, date), renderDocument(metadata, renderBody(date, { plan, reflection })));
    return (await readCheckIn(store, slug, date))!.checkIn;
  });
}

/** The days with a check-in, newest first. */
export const checkInDates = async (store: Store, slug: string): Promise<string[]> => daysOfFiles(await store.list(checkInDir(slug)));

/** The last `days` days up to today, oldest first, each with its check-in, or null when there is none. */
export async function recentCheckIns(store: Store, slug: string, days: number, now = new Date()): Promise<{ date: string; checkIn: CheckIn | null }[]> {
  await getProject(store, slug);
  const dates = Array.from({ length: days }, (_, i) => localDate(daysAgo(days - 1 - i, now)));
  const stored = await Promise.all(dates.map((date) => readCheckIn(store, slug, date)));
  return dates.map((date, i) => ({ date, checkIn: stored[i]?.checkIn ?? null }));
}
