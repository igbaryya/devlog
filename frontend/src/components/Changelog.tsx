import { useState, type FormEvent } from 'react';
import { PenLine, X } from 'lucide-react';
import { AddButton } from '@/components/AddButton';
import { FormActions } from '@/components/FormField';
import type { TaskActions } from '@/hooks/useTasks';
import type { ChangelogEntry, ChangelogInput, Task } from '@/lib/api';
import { describeCommit, parseCommits } from '@/lib/commits';
import { inputClass } from '@/lib/formClasses';
import { actorLabel } from '@/lib/tasks';
import { formatShortDay } from '@/lib/time';

/** What changed for a task and the commits it is in, the latest day first. */
export function Changelog({ task, actions }: { task: Task; actions: TaskActions }) {
  const [adding, setAdding] = useState(false);

  return (
    <div>
      {adding ? (
        <EntryForm submitLabel="Add" onSave={(input) => actions.addChange(task.id, input)} onClose={() => setAdding(false)} />
      ) : (
        <AddButton label="Add change" onClick={() => setAdding(true)} />
      )}
      <ul>
        {latestFirst(task.changelog).map((entry) => (
          <EntryRow
            key={entry.id}
            entry={entry}
            onSave={(input) => actions.updateChange(task.id, entry.id, input)}
            onRemove={() => actions.removeChange(task.id, entry.id)}
          />
        ))}
      </ul>
    </div>
  );
}

/** By day, and within a day the one written last. */
const latestFirst = (entries: ChangelogEntry[]) => [...entries].reverse().sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));

function EntryRow({ entry, onSave, onRemove }: { entry: ChangelogEntry; onSave: (input: ChangelogInput) => Promise<boolean>; onRemove: () => void }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <li><EntryForm entry={entry} submitLabel="Save" onSave={onSave} onClose={() => setEditing(false)} /></li>;
  return (
    <li className="group flex items-start gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60">
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug break-words">{entry.text}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
          <span>{[entry.date && formatShortDay(entry.date), actorLabel(entry.by)].filter(Boolean).join(', ')}</span>
          {entry.commits.map((commit) => <Commit key={commit} commit={commit} />)}
        </p>
      </div>
      <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
        <button type="button" onClick={() => setEditing(true)} aria-label={`Edit ${entry.id}`} title="Edit" className="rounded p-0.5 text-muted-foreground hover:text-foreground"><PenLine size={13} /></button>
        <button type="button" onClick={onRemove} aria-label={`Delete ${entry.id}`} title="Delete" className="rounded p-0.5 text-muted-foreground hover:text-destructive"><X size={13} /></button>
      </div>
    </li>
  );
}

function Commit({ commit }: { commit: string }) {
  const { label, url } = describeCommit(commit);
  const className = 'rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] break-all';
  if (!url) return <span title={commit} className={className}>{label}</span>;
  return <a href={url} target="_blank" rel="noreferrer" title={`Open ${commit} on GitHub`} className={`${className} text-primary hover:underline`}>{label}</a>;
}

type EntryFormProps = { entry?: ChangelogEntry; submitLabel: string; onSave: (input: ChangelogInput) => Promise<boolean>; onClose: () => void };

/** Enter saves from either field; what was typed stays when that fails. */
function EntryForm({ entry, submitLabel, onSave, onClose }: EntryFormProps) {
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
