import { useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flag, Mail, PenLine, Printer } from 'lucide-react';
import { Button, Toolbar } from 'glisse';
import { Byline } from '@/components/Byline';
import { DaySummary } from '@/components/DaySummary';
import { JournalEditor } from '@/components/JournalEditor';
import { JournalIndex } from '@/components/JournalIndex';
import { Markdown } from '@/components/Markdown';
import { Page } from '@/components/Page';
import { LoadError, TextSkeleton } from '@/components/Skeleton';
import { useApi } from '@/hooks/useApi';
import { useFoundPassage, useSearchedPassage } from '@/hooks/useFoundPassage';
import { useProject } from '@/hooks/useProject';
import { api, type JournalEntry, type JournalSummary } from '@/lib/api';
import { monthOf } from '@/lib/calendar';
import { emailDraftUrl, toEmailText, withoutEmptySections, wordCount } from '@/lib/journal';
import { notifyError } from '@/lib/notice';
import { printAs } from '@/lib/print';
import { dayName, formatDatedDay, formatLongDay, today } from '@/lib/time';

export function Journal() {
  const { project, version } = useProject();
  const { date } = useParams();
  const { data: entries, error } = useApi(() => api.journal.list(project.slug), `journal:${version}`);

  const selected = date ?? entries?.[0]?.date ?? today();

  return (
    <Page title="Journal" width="max-w-6xl">
      {entries ? <Day key={selected} date={selected} entries={entries} /> : error ? <LoadError message={error} /> : <TextSkeleton />}
    </Page>
  );
}

/** One day: reading or writing its entry, with the index beside it while reading. */
function Day({ date, entries }: { date: string; entries: JournalSummary[] }) {
  const { project, version } = useProject();
  const { key: visit } = useLocation();
  const [writing, setWriting] = useState(false);
  const exists = entries.some((entry) => entry.date === date);
  const { data: entry, loading, error, refetch } = useApi<JournalEntry | null>(
    () => (exists ? api.journal.get(project.slug, date) : Promise.resolve(null)),
    `${exists}:${version}`
  );
  const ready = !loading || entry !== null;
  const flag = (summarize: boolean) => api.journal.flag(project.slug, date, summarize).catch(notifyError).finally(refetch);

  if (writing) {
    return (
      <>
        <DayTitle date={date} />
        <JournalEditor slug={project.slug} date={date} stored={entry?.content ?? null} onDone={() => setWriting(false)} />
      </>
    );
  }
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17.5rem]">
      <article className="min-w-0 animate-rise">
        <DayTitle date={date}>
          <Neighbours slug={project.slug} date={date} entries={entries} />
          {entry && <TakeAway projectName={project.name} entry={entry} />}
          {entry && !entry.summary && <FlagButton entry={entry} onFlag={flag} />}
          {entry && <Button size="md" icon={<PenLine />} onClick={() => setWriting(true)}>Edit</Button>}
        </DayTitle>
        {error && <LoadError message={error} />}
        {!ready && <TextSkeleton lines={8} />}
        <PaperTitle projectName={project.name} date={date} />
        {ready && !error && (entry ? <Entry key={visit} entry={entry} onFlag={flag} /> : <EmptyDay date={date} onWrite={() => setWriting(true)} />)}
      </article>
      <aside className="pane p-4 lg:sticky lg:top-0 print:hidden">
        <JournalIndex key={monthOf(date)} slug={project.slug} entries={entries} selected={date} />
      </aside>
    </div>
  );
}

function DayTitle({ date, children }: { date: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 print:hidden">
      <div>
        <p className="text-sm text-muted-foreground">{dayName(date)}</p>
        <h2 className="mt-1 font-serif text-4xl leading-none font-semibold tracking-tight">{formatLongDay(date)}</h2>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/** Takes the place of the day's title in print, where "Today" would be wrong tomorrow. */
function PaperTitle({ projectName, date }: { projectName: string; date: string }) {
  return (
    <div className="mb-8 hidden border-b border-border pb-4 print:block">
      <p className="text-sm text-muted-foreground">{projectName}</p>
      <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight">{formatDatedDay(date)}</h2>
    </div>
  );
}

type FlagProps = { entry: JournalEntry; onFlag: (summarize: boolean) => void };

/** For a day that grew too long to read. Agents see the flag, and one of them writes the summary. */
function FlagButton({ entry, onFlag }: FlagProps) {
  const flagged = entry.summaryWanted;
  return (
    <Button
      size="md"
      icon={<Flag />}
      aria-pressed={flagged}
      tint={flagged ? 'var(--color-primary)' : undefined}
      title={flagged ? 'The next agent on this project writes the summary. Click to take the flag back.' : `${wordCount(entry.content)}. Too long? An agent sums it up, and the full entry stays.`}
      onClick={() => onFlag(!flagged)}
    >
      {flagged ? 'Flagged for summary' : 'Flag for summary'}
    </Button>
  );
}

/** The day's text. With a summary, it opens with that, unless a search result is in the full text. */
function Entry({ entry, onFlag }: FlagProps) {
  const text = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(useSearchedPassage() !== null);
  useFoundPassage(text);
  const { summary } = entry;

  return (
    <div className="pane px-6 py-8 md:px-12 md:py-11 print:border-0 print:bg-transparent print:p-0 print:shadow-none">
      <div key={entry.revision} className="mx-auto max-w-[64ch] animate-fade print:max-w-none">
        {summary && <DaySummary entry={{ ...entry, summary }} full={full} onToggleFull={() => setFull(!full)} onRemove={() => onFlag(false)} />}
        {(full || !summary) && (
          <div ref={text} className={summary ? 'mt-8 animate-fade border-t border-border pt-8' : ''}>
            <Markdown variant="page">{withoutEmptySections(entry.content) || '*This entry is empty.*'}</Markdown>
          </div>
        )}
        <div className="mt-10 border-t border-border pt-4 print:hidden"><Byline entry={entry} /></div>
      </div>
    </div>
  );
}

function EmptyDay({ date, onWrite }: { date: string; onWrite: () => void }) {
  return (
    <div className="pane border-dashed px-6 py-16 text-center">
      <p className="font-serif text-xl">{date === today() ? 'Nothing written yet today' : 'Nothing written on this day'}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {date === today() ? 'Your agent writes here as work gets done. You can also start the entry yourself.' : 'You can still add an entry for it.'}
      </p>
      <Button size="md" icon={<PenLine />} onClick={onWrite} className="mt-6">Write this entry</Button>
    </div>
  );
}

/** The entry on paper, or in an email. */
function TakeAway({ projectName, entry }: { projectName: string; entry: JournalEntry }) {
  const title = `${projectName} journal, ${formatDatedDay(entry.date)}`;
  return (
    <Toolbar
      aria-label="Print or email"
      items={[[
        { label: 'Print this entry', icon: <Printer />, onSelect: () => printAs(title) },
        { label: 'Email this entry', icon: <Mail />, href: emailDraftUrl(title, toEmailText(withoutEmptySections(entry.content))) },
      ]]}
    />
  );
}

/** To the entries before and after this day, skipping days without one. `entries` is newest first. */
function Neighbours({ slug, date, entries }: { slug: string; date: string; entries: JournalSummary[] }) {
  const navigate = useNavigate();
  const to = (label: string, icon: ReactNode, entry: JournalSummary | undefined) => ({
    label: entry ? `${label}: ${formatLongDay(entry.date)}` : label,
    icon,
    disabled: !entry,
    onSelect: () => navigate(`/${slug}/journal/${entry!.date}`),
  });

  return (
    <Toolbar
      aria-label="Entries"
      items={[[
        to('Earlier entry', <ChevronLeft />, entries.find((entry) => entry.date < date)),
        to('Later entry', <ChevronRight />, entries.findLast((entry) => entry.date > date)),
      ]]}
    />
  );
}
