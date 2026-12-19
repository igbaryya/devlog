import { useState } from 'react';
import { PenLine, X } from 'lucide-react';
import { ChangeForm } from '@/components/ChangeForm';
import type { ChangelogEntry, ChangelogInput } from '@/lib/api';
import type { ChangeActions } from '@/lib/changelog';
import { byRepo, type Commit, type RepoCommits } from '@/lib/commits';

type Props = { ownerId: string; entries: ChangelogEntry[]; byline: (entry: ChangelogEntry) => string; actions: ChangeActions };

/** Changes of one task or bug (`ownerId`), each with the commits it is in. `byline` is who made it and, where that isn't clear, when. With the
 * room for it, the commits and the byline have columns of their own beside the text. */
export function ChangeList({ ownerId, entries, byline, actions }: Props) {
  return (
    <ul className="@container">
      {entries.map((entry) => (
        <ChangeRow
          key={entry.id}
          entry={entry}
          byline={byline(entry)}
          onSave={(input) => actions.updateChange(ownerId, entry.id, input)}
          onRemove={() => actions.removeChange(ownerId, entry.id)}
        />
      ))}
    </ul>
  );
}

type RowProps = { entry: ChangelogEntry; byline: string; onSave: (input: ChangelogInput) => Promise<boolean>; onRemove: () => void };

function ChangeRow({ entry, byline, onSave, onRemove }: RowProps) {
  const [editing, setEditing] = useState(false);
  if (editing) return <li><ChangeForm entry={entry} submitLabel="Save" onSave={onSave} onClose={() => setEditing(false)} /></li>;
  return (
    <li className="group flex items-start gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60 @min-[52rem]:py-2">
      <div className="min-w-0 flex-1 @min-[52rem]:grid @min-[52rem]:grid-cols-[minmax(0,1fr)_16rem_8rem] @min-[52rem]:items-baseline @min-[52rem]:gap-x-6">
        <p className="text-sm leading-snug break-words">{entry.text}</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-muted-foreground @min-[52rem]:contents">
          <span className="@min-[52rem]:order-last">{byline}</span>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {byRepo(entry.commits).map((group) => <RepoLine key={group.repo} {...group} />)}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
        <button type="button" onClick={() => setEditing(true)} aria-label={`Edit ${entry.id}`} title="Edit" className="rounded p-0.5 text-muted-foreground hover:text-foreground"><PenLine size={13} /></button>
        <button type="button" onClick={onRemove} aria-label={`Delete ${entry.id}`} title="Delete" className="rounded p-0.5 text-muted-foreground hover:text-destructive"><X size={13} /></button>
      </div>
    </li>
  );
}

function RepoLine({ repo, commits }: RepoCommits) {
  return (
    <span className="flex items-baseline gap-1.5">
      {repo && <span title={repo} className="max-w-40 shrink-0 truncate">{repo}</span>}
      <span className="flex flex-wrap gap-x-1.5 gap-y-1">
        {commits.map((commit) => <CommitHash key={commit.commit} {...commit} />)}
      </span>
    </span>
  );
}

function CommitHash({ commit, hash, url }: Commit) {
  const className = 'rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] break-all';
  if (!url) return <span title={commit} className={className}>{hash}</span>;
  return <a href={url} target="_blank" rel="noreferrer" title={`Open ${commit} on GitHub`} className={`${className} text-primary hover:underline`}>{hash}</a>;
}
