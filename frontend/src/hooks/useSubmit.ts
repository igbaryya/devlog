import { useState, type FormEvent } from 'react';

/** Form submit state: runs `save`, then `onSaved` with what it returned; keeps the backend's error message for display. */
export function useSubmit<T>(save: () => Promise<T>, onSaved: (saved: T) => void) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onSaved(await save());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return { saving, error, submit };
}
