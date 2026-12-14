import { beforeEach, describe, expect, it } from 'vitest';
import { projectFile } from '../storage/paths';
import type { Store } from '../storage/store';
import { storeWithProject } from '../test/helpers';
import { getProject, updateProject } from './projects';
import { learnWords, saveWords } from './words';

const ENTRY = 'The build server moved, and the AI service answers faster.';

describe('names for the same thing', () => {
  let store: Store;

  const words = async () => (await getProject(store, 'devlog')).words;
  const learn = (name: string, writtenAs: string) => learnWords(store, 'devlog', [{ name, writtenAs }], ENTRY);

  beforeEach(async () => {
    store = await storeWithProject();
  });

  it('are kept in project.md', async () => {
    await saveWords(store, 'devlog', { words: [['Jenkins', 'build server']], baseWords: [] });
    expect(await store.read(projectFile('devlog'))).toContain('words: [[Jenkins, build server]]');
  });

  it('survive a change to the rest of the project', async () => {
    await saveWords(store, 'devlog', { words: [['Jenkins', 'build server']], baseWords: [] });
    await updateProject(store, 'devlog', { name: 'My log' });
    expect(await words()).toEqual([['Jenkins', 'build server']]);
  });

  it('are learned from an agent, without the article and without repeats', async () => {
    await learn('Jenkins', 'the build server');
    await learn('jenkins', 'Build server');
    await learn('Egoz', 'the AI service');
    expect(await words()).toEqual([['Jenkins', 'build server'], ['Egoz', 'AI service']]);
  });

  it('collect every wording of one name in one list', async () => {
    await saveWords(store, 'devlog', { words: [['Jenkins', 'build machine']], baseWords: [] });
    await learn('Jenkins', 'build server');
    expect(await words()).toEqual([['Jenkins', 'build machine', 'build server']]);
  });

  it('are refused when the entry never says it, or both are the same word', async () => {
    expect(await learn('Hive', 'deployment tool')).toEqual({ namesRefused: ["Hive = deployment tool: the entry doesn't say that"] });
    expect(await learn('Build-server', 'build server')).toEqual({ namesRefused: ['Build-server = build server: both are the same word'] });
    expect(await words()).toEqual([]);
  });

  it('stay out once the developer took them out, until the developer puts them back', async () => {
    await learn('Jenkins', 'build server');
    await saveWords(store, 'devlog', { words: [], baseWords: [['Jenkins', 'build server']] });
    expect(await learn('Jenkins', 'build server')).toEqual({ namesRefused: ['Jenkins = build server: the developer took this one out'] });
    expect(await words()).toEqual([]);

    await saveWords(store, 'devlog', { words: [['Jenkins', 'build server']], baseWords: [] });
    expect(await learn('Jenkins', 'build server')).toEqual({});
    expect(await words()).toEqual([['Jenkins', 'build server']]);
  });

  it('that an agent added while the developer was editing are not lost', async () => {
    await learn('Jenkins', 'build server');
    const baseWords = await words();
    await learn('Egoz', 'AI service');
    await saveWords(store, 'devlog', { words: [['Jenkins', 'build server', 'old laptop']], baseWords });
    expect(await words()).toEqual([['Jenkins', 'build server', 'old laptop'], ['Egoz', 'AI service']]);
  });
});
