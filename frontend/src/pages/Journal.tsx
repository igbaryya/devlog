import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, PenLine } from 'lucide-react';
import { Byline } from '@/components/Byline';
import { JournalEditor } from '@/components/JournalEditor';
import { JournalIndex } from '@/components/JournalIndex';
import { Markdown } from '@/components/Markdown';
import { PageHeader } from '@/components/PageHeader';
import { LoadError, TextSkeleton } from '@/components/Skeleton';
import { useApi } from '@/hooks/useApi';
import { useProject } from '@/hooks/useProject';
import { api, type JournalEntry, type JournalSummary } from '@/lib/api';
import { monthOf } from '@/lib/calendar';
import { buttonClass, iconButtonClass } from '@/lib/formClasses';
import { withoutEmptySections } from '@/lib/journal';
import { dayName, formatLongDay, today } from '@/lib/time';

export function Journal() {
  const { project, version } = useProject();
  const { date } = useParams();
  const { data: entries, error } = useApi(() => api.journal.list(project.slug), `journal:${version}`);

  if (!entries) return <Page>{error ? <LoadError message={error} /> : <TextSkeleton />}</Page>;

  const selected = date ?? entries[0]?.date ?? today();
  return <Page>{<Day key={selected} date={selected} entries={entries} />}</Page>;
}

function Page({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6 md:p-10">
      <PageHeader title="Journal" />
      {children}
    </div>
  );
}

/** One day: reading or writing its entry, with the index beside it while reading. */
function Day({ date, entries }: { date: string; entries: JournalSummary[] }) {
  const { project, version } = useProject();
  const [writing, setWriting] = useState(false);
  const exists = entries.some((entry) => entry.date === date);
  const { data: entry, loading, error } = useApi<JournalEntry | null>(
    () => (exists ? api.journal.get(project.slug, date) : Promise.resolve(null)),
    `${exists}:${version}`
  );
  const ready = !loading || entry !== null;

  if (writing) {
    return (
      <>
        <DayTitle date={date} />
        <JournalEditor slug={project.slug} date={date} stored={entry?.content ?? null} onDone={() => setWriting(false)} />
      </>
    );
  }
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_16.5rem]">
      <article className="min-w-0 animate-rise">
        <div className="mb-6 flex items-end justify-between gap-4">
          <DayTitle date={date} />
          <div className="flex items-center gap-1">
            <Neighbours slug={project.slug} date={date} entries={entries} />
            {entry && <button type="button" onClick={() => setWriting(true)} className={`${buttonClass.quiet} ml-2`}><PenLine size={14} /> Edit</button>}
          </div>
        </div>
        {error && <LoadError message={error} />}
        {!ready && <TextSkeleton lines={8} />}
        {ready && !error && (entry ? <Entry entry={entry} /> : <EmptyDay date={date} onWrite={() => setWriting(true)} />)}
      </article>
      <aside className="lg:sticky lg:top-10">
        <JournalIndex key={monthOf(date)} slug={project.slug} entries={entries} selected={date} />
      </aside>
    </div>
  );
}

function DayTitle({ date }: { date: string }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{dayName(date)}</p>
      <h2 className="mt-1 font-serif text-4xl leading-none font-semibold tracking-tight">{formatLongDay(date)}</h2>
    </div>
  );
}

function Entry({ entry }: { entry: JournalEntry }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-6 py-8 shadow-card md:px-12 md:py-11">
      <div key={entry.revision} className="mx-auto max-w-[64ch] animate-fade">
        <Markdown variant="page">{withoutEmptySections(entry.content) || '*This entry is empty.*'}</Markdown>
        <div className="mt-10 border-t border-border pt-4"><Byline entry={entry} /></div>
      </div>
    </div>
  );
}

function EmptyDay({ date, onWrite }: { date: string; onWrite: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-input px-6 py-16 text-center">
      <p className="font-serif text-xl">{date === today() ? 'Nothing written yet today' : 'Nothing written on this day'}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {date === today() ? 'Your agent writes here as work gets done. You can also start the entry yourself.' : 'You can still add an entry for it.'}
      </p>
      <button type="button" onClick={onWrite} className={`${buttonClass.quiet} mt-6`}><PenLine size={14} /> Write this entry</button>
    </div>
  );
}

/** To the entries before and after this day, skipping days without one. `entries` is newest first. */
function Neighbours({ slug, date, entries }: { slug: string; date: string; entries: JournalSummary[] }) {
  const earlier = entries.find((entry) => entry.date < date);
  const later = entries.findLast((entry) => entry.date > date);
  return (
    <>
      <Neighbour slug={slug} label="Earlier entry" date={earlier?.date}><ChevronLeft size={17} /></Neighbour>
      <Neighbour slug={slug} label="Later entry" date={later?.date}><ChevronRight size={17} /></Neighbour>
    </>
  );
}

function Neighbour({ slug, label, date, children }: { slug: string; label: string; date: string | undefined; children: ReactNode }) {
  if (!date) return <span aria-hidden className={`${iconButtonClass} pointer-events-none opacity-40`}>{children}</span>;
  return <Link to={`/${slug}/journal/${date}`} aria-label={label} title={formatLongDay(date)} className={iconButtonClass}>{children}</Link>;
}
