import type { JournalEntry } from '@/lib/api';
import { actorLabel } from '@/lib/tasks';
import { formatDateTime, timeAgo } from '@/lib/time';

/** When an entry was last updated, and by whom. */
export function Byline({ entry }: { entry: JournalEntry }) {
  if (!entry.updated) return null;
  return (
    <p className="text-sm text-muted-foreground" title={formatDateTime(entry.updated)}>
      Updated {timeAgo(entry.updated)}{entry.updatedBy && ` by ${entry.updatedBy === 'you' ? 'you' : actorLabel(entry.updatedBy)}`}
    </p>
  );
}
