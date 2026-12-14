import { useState } from 'react';

type Edit = { text: string; /** The version being edited; undefined once the developer has seen that it changed. */ revision?: string };

/**
 * Editing one field in place. The stored value shows until typing starts; `commit` saves what was typed and, when that
 * fails, keeps it on screen. A second commit after a failed one goes through, because the developer has been told by then.
 */
export function useInlineEdit(stored: string, revision: string, save: (text: string, revision: string) => Promise<boolean>) {
  const [edit, setEdit] = useState<Edit | null>(null);

  const commit = async () => {
    const text = edit?.text.trim();
    if (!edit || text === undefined || text === stored) return setEdit(null);
    const saved = await save(text, edit.revision ?? revision);
    setEdit(saved ? null : { text: edit.text });
  };

  return {
    text: edit?.text ?? stored,
    change: (text: string) => setEdit((prev) => ({ revision, ...prev, text })),
    commit,
    cancel: () => setEdit(null),
  };
}
