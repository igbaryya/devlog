import { useEffect, useState, useSyncExternalStore } from 'react';
import { createDraft } from '@/lib/draft';
import { api } from '@/lib/api';

/** The entry being written: saved while typing, when leaving the editor and when the tab goes away. */
export function useJournalDraft(slug: string, date: string, stored: string | null, blank: string) {
  const [draft] = useState(() =>
    createDraft(stored ?? blank, async (content, baseContent) => {
      // For a day with no entry yet, the sections it starts from aren't something the file had.
      const base = stored === null && baseContent === blank ? '' : baseContent;
      return (await api.journal.save(slug, date, { content, baseContent: base })).content;
    })
  );
  const state = useSyncExternalStore(draft.subscribe, draft.getState);

  useEffect(() => {
    if (stored !== null) draft.receive(stored);
  }, [draft, stored]);

  useEffect(() => {
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') void draft.flush();
    };
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden);
      void draft.flush();
    };
  }, [draft]);

  return { ...state, edit: draft.edit, flush: draft.flush };
}
