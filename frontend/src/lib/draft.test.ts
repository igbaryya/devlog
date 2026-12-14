import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDraft } from '@/lib/draft';

describe('createDraft', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('saves once typing stops, with the text the edit started from', async () => {
    const save = vi.fn(async (text: string) => text);
    const draft = createDraft('a', save, 100);
    draft.edit('ab');
    draft.edit('abc');
    expect(draft.getState().status).toBe('unsaved');
    await vi.advanceTimersByTimeAsync(100);
    expect(save.mock.calls).toEqual([['abc', 'a']]);
    expect(draft.getState().status).toBe('saved');
  });

  it('keeps a trailing space the backend trims, so the cursor does not jump', async () => {
    const draft = createDraft('', async (text) => text.trim(), 100);
    draft.edit('hello ');
    await draft.flush();
    expect(draft.getState().text).toBe('hello ');
  });

  it('shows the merged text when someone else saved meanwhile', async () => {
    const draft = createDraft('a', async (text) => `${text}\n\ntheirs`, 100);
    draft.edit('mine');
    await draft.flush();
    expect(draft.getState().text).toBe('mine\n\ntheirs');
  });

  it('does not replace what was typed while a save was under way, and saves that next', async () => {
    const release: ((text: string) => void)[] = [];
    const save = vi.fn<(text: string, base: string) => Promise<string>>(() => new Promise((resolve) => release.push(resolve)));
    const draft = createDraft('a', save, 100);

    draft.edit('b');
    const flushed = draft.flush();
    draft.edit('bc');
    release[0]('b\n\ntheirs');
    await vi.advanceTimersByTimeAsync(0);
    expect(draft.getState().text).toBe('bc');
    expect(save.mock.calls[1]).toEqual(['bc', 'b']);

    release[1]('bc\n\ntheirs');
    await flushed;
    expect(draft.getState()).toMatchObject({ text: 'bc\n\ntheirs', status: 'saved' });
  });

  it('keeps the text when a save fails, and tries again', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('offline')).mockImplementation(async (text: string) => text);
    const draft = createDraft('a', save, 100);
    draft.edit('b');
    await draft.flush();
    expect(draft.getState()).toEqual({ text: 'b', status: 'failed', error: 'offline' });
    await draft.flush();
    expect(draft.getState()).toEqual({ text: 'b', status: 'saved', error: null });
  });

  it('follows a change from elsewhere only while nothing was typed', () => {
    const draft = createDraft('a', async (text) => text, 100);
    draft.receive('b');
    expect(draft.getState().text).toBe('b');
    draft.edit('mine');
    draft.receive('c');
    expect(draft.getState().text).toBe('mine');
  });
});
