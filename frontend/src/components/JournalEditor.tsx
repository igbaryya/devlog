import { useDeferredValue } from 'react';
import { AlertCircle, Check, Loader2 } from 'lucide-react';
import { Markdown } from '@/components/Markdown';
import { useJournalDraft } from '@/hooks/useJournalDraft';
import type { DraftState } from '@/lib/draft';
import { buttonClass } from '@/lib/formClasses';
import { BLANK_ENTRY } from '@/lib/journal';

type Props = { slug: string; date: string; stored: string | null; onDone: () => void };

/** Writing an entry: the Markdown on the left, how it reads on the right. Saves by itself; Done saves and goes back to reading. */
export function JournalEditor({ slug, date, stored, onDone }: Props) {
  const { text, status, error, edit, flush } = useJournalDraft(slug, date, stored, BLANK_ENTRY);
  const preview = useDeferredValue(text);

  return (
    <div
      className="animate-rise"
      onKeyDown={(e) => {
        if (e.key !== 's' || !(e.metaKey || e.ctrlKey)) return;
        e.preventDefault();
        void flush();
      }}
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <SaveStatus status={status} error={error} />
        <div className="flex gap-2">
          <button type="button" onClick={() => flush()} disabled={status === 'saved' || status === 'saving'} className={buttonClass.quiet}>Save</button>
          <button type="button" onClick={() => flush().then(onDone)} className={buttonClass.primary}>Done</button>
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <textarea
          autoFocus
          value={text}
          onChange={(e) => edit(e.target.value)}
          aria-label="Journal entry, in Markdown"
          spellCheck
          className="field-sizing-content min-h-[60dvh] w-full resize-none rounded-2xl border border-input bg-card p-6 font-serif text-[1.0625rem] leading-[1.7] transition-shadow focus:border-primary/60 focus:ring-3 focus:ring-primary/10 focus:outline-none md:p-8"
        />
        <div aria-label="Preview" className="hidden p-6 lg:block md:p-8">
          <Markdown variant="page">{preview}</Markdown>
        </div>
      </div>
    </div>
  );
}

const STATUS: Record<DraftState['status'], { text: string; icon: typeof Check | null }> = {
  saved: { text: 'Saved', icon: Check },
  unsaved: { text: 'Not saved yet', icon: null },
  saving: { text: 'Saving…', icon: Loader2 },
  failed: { text: 'Couldn’t save', icon: AlertCircle },
};

function SaveStatus({ status, error }: Pick<DraftState, 'status' | 'error'>) {
  const { text, icon: Icon } = STATUS[status];
  return (
    <p key={status} role="status" className={`flex animate-fade items-center gap-1.5 text-sm ${status === 'failed' ? 'text-destructive' : 'text-muted-foreground'}`}>
      {Icon && <Icon size={14} className={status === 'saving' ? 'animate-spin' : status === 'saved' ? 'text-success' : ''} />}
      {error ? `${text}: ${error}` : text}
    </p>
  );
}
