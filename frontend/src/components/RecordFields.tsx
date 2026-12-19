import { useState, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from 'glisse';
import { Markdown } from '@/components/Markdown';
import { Modal } from '@/components/Modal';
import { useInlineEdit } from '@/hooks/useInlineEdit';
import { iconButtonClass, inputClass } from '@/lib/formClasses';
import { actorLabel } from '@/lib/tasks';
import { formatDateTime, timeAgo } from '@/lib/time';

/** What the panel of a task and of a bug both have: the title and description, edited where they stand, the history, and a way to delete it. */

/** Saves the text with the revision it was edited from, and answers whether that worked. */
type Save = (text: string, revision: string) => Promise<boolean>;

export function TitleField({ text, revision, onSave }: { text: string; revision: string; onSave: Save }) {
  const title = useInlineEdit(text, revision, onSave);
  return (
    <textarea
      rows={1}
      value={title.text}
      onChange={(e) => title.change(e.target.value.replace(/\n/g, ' '))}
      onBlur={() => (title.text.trim() ? title.commit() : title.cancel())}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      aria-label="Title"
      maxLength={300}
      className="-mx-2 field-sizing-content w-[calc(100%+1rem)] resize-none rounded-lg bg-transparent px-2 py-1 text-xl leading-snug font-semibold tracking-tight transition-colors hover:bg-muted/60 focus:bg-muted/60 focus:outline-none"
    />
  );
}

/** `empty` is what it says while there is no description. */
export function DescriptionField({ text, revision, empty, onSave }: { text: string; revision: string; empty: string; onSave: Save }) {
  const [writing, setWriting] = useState(false);
  const description = useInlineEdit(text, revision, async (typed, from) => {
    const saved = await onSave(typed, from);
    if (!saved) setWriting(true);
    return saved;
  });

  const finish = (end: () => void) => {
    setWriting(false);
    end();
  };

  if (!writing) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label="Edit description"
        onClick={(e) => !(e.target as HTMLElement).closest('a') && setWriting(true)}
        onKeyDown={(e) => e.key === 'Enter' && setWriting(true)}
        className="-mx-2 cursor-text rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60"
      >
        {text ? <Markdown>{description.text}</Markdown> : <p className="text-sm text-muted-foreground">{empty}</p>}
      </div>
    );
  }
  return (
    <div className="-mx-2">
      <textarea
        autoFocus
        value={description.text}
        onChange={(e) => description.change(e.target.value)}
        onBlur={() => finish(description.commit)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') finish(description.cancel);
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) e.currentTarget.blur();
        }}
        aria-label="Description"
        className={`${inputClass} field-sizing-content min-h-28 resize-none leading-relaxed`}
      />
      <p className="mt-1.5 px-1 text-xs text-muted-foreground">Markdown works here. Saves when you click away; Esc drops the changes.</p>
    </div>
  );
}

type Event = { at: string; actor: string; text: string };

/** Newest first, as the backend sends it. Nothing while it loads. */
export function HistoryList({ events }: { events: Event[] | undefined }) {
  return (
    <ol className="space-y-2.5 text-sm">
      {events?.map((event, i) => (
        <li key={`${event.at}-${i}`} className="animate-fade">
          <p className="leading-snug break-words">{event.text}</p>
          <p className="mt-0.5 text-xs text-muted-foreground" title={formatDateTime(event.at)}>{actorLabel(event.actor)}, {timeAgo(event.at)}</p>
        </li>
      ))}
    </ol>
  );
}

/** Asks first. `label` names what goes, "Delete task"; `message` says what happens to it. */
export function DeleteRecord({ id, label, message, onDelete }: { id: string; label: string; message: ReactNode; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAsking(true)} aria-label={label} title={label} className={iconButtonClass}><Trash2 size={15} /></button>
      <Modal open={asking} title={`Delete ${id}?`} onClose={() => setAsking(false)}>
        <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={() => setAsking(false)}>Cancel</Button>
          <Button destructive onClick={() => { setAsking(false); onDelete(); }}>{label}</Button>
        </div>
      </Modal>
    </>
  );
}
