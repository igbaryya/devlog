import { beforeAll, describe, expect, it } from 'vitest';
import { journalFile, tasksFile } from '../storage/paths';
import type { Store } from '../storage/store';
import { storeWithProject } from '../test/helpers';
import { RECIPE_NOW, recipeStore } from '../test/recipeProject';
import { uiActor } from '../utils/actor';
import { saveEntry } from './journal';
import { search, type SearchResult } from './search';

const textOf = (result: SearchResult) => result.passages.map(({ pieces }) => pieces.map((piece) => piece.text).join('')).join('\n');
const hitsOf = (result: SearchResult) => result.passages.flatMap(({ pieces }) => pieces.filter((piece) => piece.hit).map((piece) => piece.text));

describe('search', () => {
  let store: Store;

  const find = (q: string, kind?: 'journal' | 'task') => search(store, 'recipes', { q, kind }, RECIPE_NOW);
  const idsOf = async (q: string) => (await find(q)).results.map(({ id }) => id);

  beforeAll(async () => {
    store = await recipeStore();
  });

  describe('puts the right result in the top three', () => {
    it.each([
      // The word itself, in another form
      ['paypal', '2026-11-11'],
      ['releases', '2026-10-12'],
      ['translated', '2026-11-25'],
      ['timers', 'REC-002'],
      ['upload', '2026-12-13'],
      // Other words for the same thing
      ['login', '2026-09-21'],
      ['auth', '2026-09-21'],
      ['outage', '2026-10-05'],
      ['rollback', '2026-10-12'],
      ['deploy', '2026-10-12'],
      ['performance', '2026-10-20'],
      ['refund', '2026-11-18'],
      ['invoice', '2026-11-18'],
      ['rtl', '2026-11-25'],
      ['ci', '2026-12-01'],
      ['pictures', '2026-12-13'],
      // The project's own names
      ['souschef', '2026-11-02'],
      ['jenkins', '2026-12-01'],
      ['sous-chef expensive', '2026-11-02'],
      // Typos
      ['paypall', '2026-11-11'],
      ['amzon', '2026-12-08'],
      ['kindel', '2026-12-08'],
      ['cookbok', 'REC-003'],
      // Several words
      ['why did we drop the old login', '2026-09-21'],
      ['tests failing', '2026-12-01'],
      ['build server laptop', '2026-12-01'],
      ['shopping list share', 'REC-001'],
      ['disk full', '2026-10-05'],
      // Half typed
      ['ingred', '2026-10-12'],
      // Parts of a task
      ['invite by email', 'REC-001'],
      ['taken back link', 'REC-001'],
      ['REC-002', 'REC-002'],
      ['rec-2', 'REC-002'],
    ])('for "%s"', async (q, id) => {
      const top = (await find(q)).results.slice(0, 3);
      expect(top.find((result) => result.id === id)).toMatchObject({ missing: [] });
    });
  });

  it.each(['hiring', 'competitor', 'blockchain', 'xyzzy'])('finds nothing for "%s" instead of guessing', async (q) => {
    expect(await find(q)).toMatchObject({ results: [], corrected: [] });
  });

  it('leaves out results that lack a word as long as others have them all', async () => {
    const { results } = await find('paypal rules');
    expect(results.map(({ id, missing }) => [id, missing])).toEqual([['2026-12-08', []]]);
  });

  it('offers the closest results when none has every word, and says what each one lacks', async () => {
    const { results } = await find('paypal giraffe');
    expect(results.map(({ id, missing }) => [id, missing])).toEqual([
      ['2026-11-11', ['giraffe']],
      ['2026-12-08', ['giraffe']],
    ]);
  });

  it('finds right-to-left work by "rtl", but not the other way round by the name of a language', async () => {
    expect((await find('rtl')).related).toEqual([{ typed: 'rtl', found: expect.arrayContaining(['right to left', 'Hebrew']) }]);
    expect((await find('hebrew')).related).toEqual([]);
  });

  describe('puts first', () => {
    /** Two days that both match; the older one comes first in the list. */
    const order = async (q: string, older: string, newer: string) => {
      const own = await storeWithProject();
      await saveEntry(own, 'devlog', '2026-11-01', { content: older, baseContent: '' }, uiActor);
      await saveEntry(own, 'devlog', '2026-12-01', { content: newer, baseContent: '' }, uiActor);
      return (await search(own, 'devlog', { q }, RECIPE_NOW)).results.map(({ id }) => (id === '2026-11-01' ? 'older' : 'newer'));
    };

    it('the day that has the words together, however often another one has them apart', async () => {
      const together = 'A long walk through the town and back, where somebody had painted a giraffe on the side of a small boat.';
      const apart = 'Giraffe, giraffe, giraffe.\n\nBoat, boat, boat.';
      expect(await order('giraffe boat', together, apart)).toEqual(['older', 'newer']);
    });

    it('the typed word, before another word for the same thing', async () => {
      expect(await order('login', 'The login works.', 'The sign-in works.')).toEqual(['older', 'newer']);
    });

    it('the bullet that is about it, before one that mentions it', async () => {
      expect(await order('giraffe', '- **The giraffe.** It is finished and looks good.', '- **The cover.** It has a giraffe and looks good.')).toEqual(['older', 'newer']);
    });

    it('the recent day, when two are about as good', async () => {
      expect(await order('giraffe', 'I drew a giraffe today.', 'I drew a giraffe again today.')).toEqual(['newer', 'older']);
    });
  });

  it('marks what was found and says which other wording it was', async () => {
    const { results, related } = await find('login');
    expect(hitsOf(results[0])).toContain('sign-in');
    expect(related).toEqual([{ typed: 'login', found: ['sign in'] }]);
  });

  it('says how it read a typo', async () => {
    expect((await find('kindel')).corrected).toEqual([{ typed: 'kindel', used: 'kindle' }]);
  });

  it('takes quoted words as they are written', async () => {
    expect((await find('"old sign-in"')).results.map(({ id }) => id)).toEqual(['2026-09-21']);
    expect((await find('"login"')).results).toEqual([]);
    expect((await find('"sign"')).results.map(({ id }) => id)).toEqual(['2026-09-21']);
  });

  it('keeps to the period that was named', async () => {
    expect(await idsOf('paypal november')).toEqual(['2026-11-11']);
    expect(await idsOf('paypal in december')).toEqual(['2026-12-08']);
    expect(await find('paypal september')).toMatchObject({ results: [], period: { from: '2026-09-01', to: '2026-09-30', typed: 'september' } });
  });

  it('lists everything in a period, newest first', async () => {
    expect((await find('november', 'journal')).results.map(({ id }) => id)).toEqual(['2026-11-25', '2026-11-18', '2026-11-11', '2026-11-02']);
  });

  it('shows only the journal or only tasks, and counts both', async () => {
    const { results, counts } = await find('cookbook', 'task');
    expect(results.map(({ id }) => id)).toEqual(['REC-003']);
    expect(counts).toEqual({ journal: 1, task: 1, bug: 0 });
  });

  it('shows a task with its title and status', async () => {
    const [first] = (await find('timer iphone')).results;
    expect(first).toMatchObject({ kind: 'task', id: 'REC-002', task: { title: 'Find out why the timer stops on iPhone', status: 'in-progress' } });
  });

  it('sees an edit made in a text editor in the next search', async () => {
    const own = await recipeStore();
    const file = journalFile('recipes', '2026-12-13');
    const ids = async () => (await search(own, 'recipes', { q: 'giraffe' }, RECIPE_NOW)).results.map(({ id }) => id);
    expect(await ids()).toEqual([]);
    await own.write(file, `${await own.read(file)}\nA giraffe on the cover.\n`);
    expect(await ids()).toEqual(['2026-12-13']);
    await own.write(tasksFile('recipes'), (await own.read(tasksFile('recipes')))!.replace('It stops when the phone locks.', 'A giraffe sat on it.'));
    expect(await ids()).toEqual(expect.arrayContaining(['2026-12-13', 'REC-002']));
  });

  it('cuts a long passage around what it found', async () => {
    const own = await recipeStore();
    const file = journalFile('recipes', '2026-12-13');
    await own.write(file, `${await own.read(file)}\n${'Some words before it. '.repeat(40)}Then a giraffe came by. ${'And some after it. '.repeat(40)}\n`);
    const [result] = (await search(own, 'recipes', { q: 'giraffe' }, RECIPE_NOW)).results;
    expect(textOf(result)).toMatch(/^….*a giraffe came by.*…$/);
    expect(textOf(result).length).toBeLessThan(280);
  });
});
