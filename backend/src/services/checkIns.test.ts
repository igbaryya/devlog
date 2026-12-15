import { beforeEach, describe, expect, it } from 'vitest';
import { saveCheckInSchema } from '../schemas/checkIns';
import { checkInFile } from '../storage/paths';
import type { Store } from '../storage/store';
import { storeWithProject } from '../test/helpers';
import { daysAgo, localDate } from '../utils/dates';
import { getCheckIn, recentCheckIns, saveCheckIn } from './checkIns';

const today = localDate();

describe('check-ins', () => {
  let store: Store;
  const save = (input: Parameters<typeof saveCheckIn>[3], date = today) => saveCheckIn(store, 'devlog', date, input);

  beforeEach(async () => {
    store = await storeWithProject();
  });

  it('keeps the morning plan when the evening adds how it went', async () => {
    await save({ plan: '- Ship the overview\n- Rest' });
    const evening = await save({ reflection: 'Shipped it.\n\nRest can wait.', satisfaction: 4 });
    expect(evening).toMatchObject({ plan: '- Ship the overview\n- Rest', reflection: 'Shipped it.\n\nRest can wait.', satisfaction: 4 });
  });

  it('is a Markdown file anyone can read', async () => {
    await save({ plan: 'Ship the overview.', satisfaction: 5 });
    const file = (await store.read(checkInFile('devlog', today)))!;
    expect(file).toContain(`project: devlog\ndate: ${today}\ntype: check-in\nsatisfaction: 5`);
    expect(file).toContain('## Plan\n\nShip the overview.');
    expect(file).not.toContain('How It Went');
  });

  it('takes a text or the rating away again', async () => {
    await save({ plan: 'Ship it.', reflection: 'Did.', satisfaction: 2 });
    expect(await save({ plan: '', satisfaction: null })).toMatchObject({ plan: null, reflection: 'Did.', satisfaction: null });
  });

  it('reads an edit made in a text editor, and ignores a rating that isn\'t one', async () => {
    await store.write(checkInFile('devlog', today), `---\nsatisfaction: 11\n---\n\n## plan\n\nBy hand.\n`);
    expect(await getCheckIn(store, 'devlog', today)).toMatchObject({ plan: 'By hand.', reflection: null, satisfaction: null });
  });

  it('refuses headings that would split the plan', () => {
    expect(saveCheckInSchema.safeParse({ plan: '## Later\n\nMore' }).success).toBe(false);
    expect(saveCheckInSchema.safeParse({ plan: '### Later\n\nMore' }).success).toBe(true);
    expect(saveCheckInSchema.safeParse({ satisfaction: 6 }).success).toBe(false);
  });

  it('lists the last days up to today, with gaps', async () => {
    await save({ satisfaction: 3 }, localDate(daysAgo(2)));
    await save({ plan: 'Today.' });
    const days = await recentCheckIns(store, 'devlog', 3);
    expect(days.map(({ date, checkIn }) => [date, checkIn?.satisfaction ?? null])).toEqual([
      [localDate(daysAgo(2)), 3],
      [localDate(daysAgo(1)), null],
      [today, null],
    ]);
    expect(days[2].checkIn?.plan).toBe('Today.');
  });
});
