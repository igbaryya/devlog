/**
 * A text being edited while someone else may save it too. Keeps the text it was last in step with (`base`) next to the
 * draft and sends both, so the backend can merge instead of overwriting. Saves run one at a time.
 */

export type DraftState = { text: string; status: 'saved' | 'unsaved' | 'saving' | 'failed'; error: string | null };

type Save = (text: string, base: string) => Promise<string>;

const AUTOSAVE_MS = 1200;

export function createDraft(initial: string, save: Save, delay = AUTOSAVE_MS) {
  let state: DraftState = { text: initial, status: 'saved', error: null };
  let base = initial;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saving: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const update = (patch: Partial<DraftState>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  async function saveOnce() {
    const sent = state.text;
    update({ status: 'saving', error: null });
    try {
      const stored = await save(sent, base);
      settle(sent, stored);
    } catch (err) {
      update({ status: 'failed', error: err instanceof Error ? err.message : String(err) });
    }
  }

  /** `stored` differs from what was sent only when it was merged with someone else's save. */
  function settle(sent: string, stored: string) {
    const merged = stored !== sent.trim();
    const typedSince = state.text !== sent;
    base = merged && !typedSince ? stored : sent;
    if (typedSince) update({ status: 'unsaved' });
    else update({ status: 'saved', text: merged ? stored : sent });
  }

  async function flush(): Promise<void> {
    clearTimeout(timer);
    while (saving) await saving;
    if (state.text === base) return;
    saving = saveOnce().finally(() => {
      saving = null;
    });
    await saving;
    if (state.status === 'unsaved') await flush();
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    edit(text: string) {
      update({ text, status: text === base ? 'saved' : 'unsaved' });
      clearTimeout(timer);
      timer = setTimeout(flush, delay);
    },
    /** The stored text changed elsewhere. An untouched draft follows it; a changed one is merged on its next save. */
    receive(stored: string) {
      if (saving || state.text !== base || stored === base.trim()) return;
      base = stored;
      update({ text: stored });
    },
    flush,
  };
}

export type Draft = ReturnType<typeof createDraft>;
