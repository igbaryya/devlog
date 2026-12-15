import { ChevronDown, X } from 'lucide-react';
import { Markdown } from '@/components/Markdown';
import type { JournalEntry } from '@/lib/api';
import { iconButtonClass } from '@/lib/formClasses';
import { wordCount } from '@/lib/journal';

type Props = { entry: JournalEntry & { summary: string }; full: boolean; onToggleFull: () => void; onRemove: () => void };

/** What a long day opens with: the day in short, and the way to all of it. */
export function DaySummary({ entry, full, onToggleFull, onRemove }: Props) {
  return (
    <section aria-label="Summary">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h3 className="text-sm font-medium text-muted-foreground">Summary</h3>
        <button type="button" onClick={onRemove} aria-label="Remove the summary" title="Remove the summary" className={`${iconButtonClass} print:hidden`}><X size={15} /></button>
      </div>
      <Markdown variant="page">{entry.summary}</Markdown>
      {entry.summaryWanted && <p className="mt-4 text-sm text-muted-foreground print:hidden">The entry changed after this was written. The next agent on this project brings it up to date.</p>}
      <button type="button" onClick={onToggleFull} aria-expanded={full} className="mt-6 flex items-center gap-1.5 text-sm font-medium text-primary print:hidden">
        {full ? 'Show only the summary' : 'Read the full day'}
        <span className="font-normal text-muted-foreground">{wordCount(entry.content)}</span>
        <ChevronDown size={14} className={`transition-transform ${full ? 'rotate-180' : ''}`} />
      </button>
    </section>
  );
}
