import { beforeEach, describe, expect, it } from 'vitest';
import type { AgentJournalInput } from '../schemas/journal';
import { journalFile } from '../storage/paths';
import type { Store } from '../storage/store';
import { storeWithProject } from '../test/helpers';
import { agentActor, uiActor } from '../utils/actor';
import { localDate } from '../utils/dates';
import { daysWantingSummary, flagEntry, getEntry, getEntryForAgent, listEntries, saveEntry, writeEntryAsAgent } from './journal';

const agent = agentActor('claude-code');
const today = localDate();

const FULL_DAY: AgentJournalInput = {
  overview: 'I spent the day on the task board.',
  whatHappened: 'The board works end to end.\n\nSearch is half done.',
  challenges: 'Dragging cards felt jumpy for a while.',
  decisions: 'I kept everything in plain files.',
  nextSteps: 'Finish the search.',
  quote: 'Small boards carry big plans.',
};

describe('journal', () => {
  let store: Store;

  const write = (input: AgentJournalInput) => writeEntryAsAgent(store, 'devlog', input, agent);
  const read = async () => (await getEntryForAgent(store, 'devlog', today))!;
  const edit = async (from: string, to: string) => {
    const { content } = await read();
    return saveEntry(store, 'devlog', today, { content: content.replace(from, to), baseContent: content }, uiActor);
  };

  beforeEach(async () => {
    store = await storeWithProject();
  });

  it('writes a readable Markdown file named after the day', async () => {
    await write(FULL_DAY);
    const file = (await store.read(journalFile('devlog', today)))!;
    expect(file).toContain(`project: devlog\ndate: ${today}\ntype: daily-journal`);
    expect(file).toContain('## Decisions & Discoveries\n\nI kept everything in plain files.');
  });

  it('asks for every section of a new entry, and a quote', async () => {
    await expect(write({ overview: 'Only this.' })).rejects.toThrow('whatHappened, challenges, decisions, nextSteps, quote');
  });

  it('keeps the quote of the day apart from the text, until an agent has a better one', async () => {
    const { entry } = await write(FULL_DAY);
    expect(entry.quote).toBe('Small boards carry big plans.');
    expect(entry.content).not.toContain('Small boards');

    await edit('Finish the search.', 'Finish the search tomorrow.');
    expect((await write({ overview: 'A good day.', revision: (await read()).revision })).entry.quote).toBe('Small boards carry big plans.');
    expect((await write({ quote: 'It moved, so I left it alone.', revision: (await read()).revision })).entry.quote).toBe('It moved, so I left it alone.');
  });

  it('reads a day without a quote, and lets an agent add one', async () => {
    await saveEntry(store, 'devlog', today, { content: '## Overview\n\nMine.', baseContent: '' }, uiActor);
    const { quote, revision } = await read();
    expect(quote).toBeNull();
    const { entry } = await write({ quote: 'One line is a start.', revision });
    expect(entry).toMatchObject({ quote: 'One line is a start.', content: '## Overview\n\nMine.', developerWrote: ['Mine.'] });
  });

  it('asks agents to sum up a flagged day, and keeps its text and byline as they are', async () => {
    await saveEntry(store, 'devlog', today, { content: '## Overview\n\nA very long day.', baseContent: '' }, uiActor);
    const before = await read();
    expect(before).toMatchObject({ summary: null, summaryWanted: false });

    expect(await flagEntry(store, 'devlog', today, true)).toMatchObject({ summaryWanted: true, content: before.content, updated: before.updated, updatedBy: 'you' });
    expect(await daysWantingSummary(store, 'devlog')).toEqual([today]);

    const { entry } = await write({ summary: 'Long, but it worked.\n\n- One thing is still open.', revision: before.revision });
    expect(entry).toMatchObject({ summary: 'Long, but it worked.\n\n- One thing is still open.', summaryWanted: false, content: before.content, revision: before.revision });
    expect(await daysWantingSummary(store, 'devlog')).toEqual([]);
  });

  it('asks for a new summary when the text moved on, unless the same update brings one', async () => {
    await write({ ...FULL_DAY, summary: 'The board works.' });
    expect((await read()).summaryWanted).toBe(false);

    await edit('Finish the search.', 'Finish the search tomorrow.');
    expect(await read()).toMatchObject({ summary: 'The board works.', summaryWanted: true });

    const updated = await write({ overview: 'A good day.', summary: 'The board works, the search is next.', revision: (await read()).revision });
    expect(updated.entry).toMatchObject({ summary: 'The board works, the search is next.', summaryWanted: false });
  });

  it('drops the summary with the flag, and has nothing to flag on a day without an entry', async () => {
    await write({ ...FULL_DAY, summary: 'The board works.' });
    expect(await flagEntry(store, 'devlog', today, false)).toMatchObject({ summary: null, summaryWanted: false });
    expect(await store.read(journalFile('devlog', today))).not.toContain('summar');
    await expect(flagEntry(store, 'devlog', '2026-01-01', true)).rejects.toThrow('A journal entry for 2026-01-01 not found');
  });

  it('ends up with one entry when agents create the same day at once', async () => {
    const results = await Promise.allSettled([write(FULL_DAY), write(FULL_DAY), write(FULL_DAY)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await listEntries(store, 'devlog')).toHaveLength(1);
  });

  it('refuses an update based on an entry that changed since it was read', async () => {
    const { revision } = (await write(FULL_DAY)).entry;
    await write({ nextSteps: 'Ship it.', revision });
    await expect(write({ nextSteps: 'Something else.', revision })).rejects.toThrow('changed since you read it');
    expect((await read()).content).toContain('Ship it.');
  });

  it('lets an agent rework its own text', async () => {
    const { revision } = (await write(FULL_DAY)).entry;
    const { entry } = await write({ whatHappened: 'The board and the search both work.', revision });
    expect(entry.content).not.toContain('half done');
    expect(entry.developerWrote).toEqual([]);
  });

  it('does not let an agent drop or reword what the developer wrote', async () => {
    await write(FULL_DAY);
    await edit('Search is half done.', 'Search is half done, and I am proud of it.');
    const { revision, developerWrote } = await read();
    expect(developerWrote).toEqual(['Search is half done, and I am proud of it.']);

    await expect(write({ whatHappened: 'All done.', revision })).rejects.toThrow('proud of it');
    const { entry } = await write({ whatHappened: `All done.\n\n${developerWrote[0]}`, revision });
    expect(entry.content).toContain('All done.\n\nSearch is half done, and I am proud of it.');
    expect(entry.developerWrote).toEqual(developerWrote);
  });

  it('does not let an agent restore what the developer cut, also after later updates', async () => {
    await write(FULL_DAY);
    await edit('Dragging cards felt jumpy for a while.', '');
    const first = await write({ nextSteps: 'Ship it.', revision: (await read()).revision });
    await expect(write({ challenges: FULL_DAY.challenges, revision: first.entry.revision })).rejects.toThrow('leave it out');
  });

  it('lets the developer put a cut passage back', async () => {
    await write(FULL_DAY);
    await edit('Dragging cards felt jumpy for a while.', '');
    await write({ nextSteps: 'Ship it.', revision: (await read()).revision });
    await edit('## Challenges', '## Challenges\n\nDragging cards felt jumpy for a while.');
    const { entry } = await write({ overview: 'A good day.', revision: (await read()).revision });
    expect(entry.content).toContain('felt jumpy');
  });

  it('treats an edit made in a text editor as the developer\'s', async () => {
    await write(FULL_DAY);
    const file = journalFile('devlog', today);
    await store.write(file, (await store.read(file))!.replace('Finish the search.', 'Finish the search. Call Mum.'));
    expect((await read()).developerWrote).toEqual(['Finish the search. Call Mum.']);
  });

  it('merges a portal save with an update an agent made meanwhile', async () => {
    const base = (await write(FULL_DAY)).entry;
    await write({ nextSteps: 'Ship it on Monday.', revision: base.revision });
    const saved = await saveEntry(
      store,
      'devlog',
      today,
      { baseContent: base.content, content: base.content.replace('plain files.', 'plain files, and I like it.') },
      uiActor
    );
    expect(saved.content).toContain('plain files, and I like it.');
    expect(saved.content).toContain('Ship it on Monday.');
    expect(saved.content).not.toContain('Finish the search.');
  });

  it('keeps metadata added by hand, and does not touch the file when nothing changed', async () => {
    await write(FULL_DAY);
    const file = journalFile('devlog', today);
    await store.write(file, (await store.read(file))!.replace('type: daily-journal', 'type: daily-journal\nmood: good'));
    await edit('task board', 'board');
    expect(await store.read(file)).toContain('mood: good');

    const before = await store.read(file);
    const { content } = await getEntry(store, 'devlog', today);
    await saveEntry(store, 'devlog', today, { content, baseContent: content }, uiActor);
    expect(await store.read(file)).toBe(before);
  });

  it('refuses a day that has not happened', async () => {
    await expect(write({ ...FULL_DAY, date: '2999-01-01' })).rejects.toThrow("hasn't happened yet");
  });
});
