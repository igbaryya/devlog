import { useState, type FormEvent } from 'react';
import { FormActions } from '@/components/FormField';
import type { ChangelogEntry, ChangelogInput } from '@/lib/api';
import { parseCommits } from '@/lib/commits';
import { inputClass } from '@/lib/formClasses';

type Props = { entry?: ChangelogEntry; submitLabel: string; onSave: (input: ChangelogInput) => Promise<boolean>; onClose: () => void };

/** Writes or corrects a changelog entry. Enter saves from either field; what was typed stays when that fails. */
export function ChangeForm({ entry, submitLabel, onSave, onClose }: Props) {
  const [text, setText] = useState(entry?.text ?? '');
  const [commits, setCommits] = useState(entry?.commits.join(', ') ?? '');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    if (await onSave({ text, commits: parseCommits(commits) })) return onClose();
    setSaving(false);
  };

  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && onClose()} className="animate-fade space-y-2 px-2 py-1.5">
      <input required autoFocus maxLength={300} value={text} onChange={(e) => setText(e.target.value)} aria-label="What changed" placeholder="What’s different now?" className={inputClass} />
      <input
        value={commits}
        onChange={(e) => setCommits(e.target.value)}
        aria-label="Commits"
        placeholder="Commits: a1b2c3d, repo@a1b2c3d or a GitHub link"
        className={`${inputClass} font-mono text-xs`}
      />
      <FormActions saving={saving} error={null} submitLabel={submitLabel} onCancel={onClose} />
    </form>
  );
}
