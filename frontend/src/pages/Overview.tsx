import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Moon, Sun, Sunrise, Sunset, type LucideIcon } from 'lucide-react';
import { Byline } from '@/components/Byline';
import { CheckInCard, PastCheckIn } from '@/components/CheckInCard';
import { DayPicker } from '@/components/DayPicker';
import { GhostScroll } from '@/components/GhostScroll';
import { Markdown } from '@/components/Markdown';
import { MemoryCard } from '@/components/MemoryCard';
import { NeedsYou } from '@/components/NeedsYou';
import { Page } from '@/components/Page';
import { SatisfactionStrip } from '@/components/Satisfaction';
import { LoadError, TextSkeleton } from '@/components/Skeleton';
import { TaskLinks } from '@/components/TaskLinks';
import { TaskProgress } from '@/components/TaskProgress';
import { useApi } from '@/hooks/useApi';
import { useProject } from '@/hooks/useProject';
import { useHour, useMinute } from '@/hooks/useTime';
import { api, type CheckIn, type JournalEntry, type Overview as ProjectOverview } from '@/lib/api';
import { GREETING, partOfDay, type PartOfDay } from '@/lib/checkIn';
import { sectionOf, withoutEmptySections } from '@/lib/journal';
import { clockTime, dayName, formatFullDay, formatLongDay, fromDay, toDay, today } from '@/lib/time';

/** A check-in that was just saved, until the overview it was added to is read again. */
type SavedCheckIn = { basedOn: ProjectOverview | null; checkIn: CheckIn };

export function Overview() {
  const { project, version } = useProject();
  const day = useShownDay();
  const pathOf = (date: string) => (date === today() ? `/${project.slug}` : `/${project.slug}?day=${date}`);
  const hourStart = useHour();
  const hour = new Date(hourStart).getHours();
  const { data, error, refetch } = useApi(() => api.projects.overview(project.slug), `overview:${version}:${hourStart}`);
  const [saved, setSaved] = useState<SavedCheckIn | null>(null);

  const showSaved = (checkIn: CheckIn) => {
    setSaved({ basedOn: data, checkIn });
    refetch();
  };

  return (
    <Page title={project.name} width="max-w-6xl">
      <Welcome hour={hour} about={project.description} />
      {error && <LoadError message={error} />}
      {!data && !error && <TextSkeleton lines={8} />}
      {data && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="space-y-5" data-sky={partOfDay(hour)}>
            <DayPicker day={day} pathOf={pathOf} />
            {day === today() ? (
              <Today slug={project.slug} hour={hour} overview={data} checkIn={saved && saved.basedOn === data ? saved.checkIn : data.checkIn} onSaved={showSaved} />
            ) : (
              <PastDay key={project.slug} slug={project.slug} date={day} />
            )}
          </div>
          <div className="pane divide-y divide-border px-6 *:py-6">
            <Block title="Needs you" aside={data.needsYou.length > 0 && data.needsYou.length}>
              <GhostScroll height="max-h-96"><NeedsYou slug={project.slug} needs={data.needsYou} /></GhostScroll>
            </Block>
            {data.lastDays.some(({ satisfaction }) => satisfaction) && <Block title="How the days felt"><SatisfactionStrip days={data.lastDays} selected={day} pathOf={pathOf} /></Block>}
            <Block title="Progress"><TaskProgress counts={data.counts} /></Block>
            <Block title="Active" link={{ to: `/${project.slug}/tasks`, label: 'All tasks' }}>
              <GhostScroll height="max-h-96"><TaskLinks slug={project.slug} tasks={data.active} empty="Nothing in progress right now." /></GhostScroll>
            </Block>
            <Block title="Recently completed">
              <GhostScroll height="max-h-60"><TaskLinks slug={project.slug} tasks={data.recentlyDone} empty="Finished tasks show up here." /></GhostScroll>
            </Block>
          </div>
        </div>
      )}
    </Page>
  );
}

/** The day the overview shows, kept in the address as ?day=YYYY-MM-DD. Today when there is none, or one that isn't a day gone by. */
function useShownDay(): string {
  const day = useSearchParams()[0].get('day');
  return day && day < today() && toDay(fromDay(day)) === day ? day : today();
}

type TodayProps = { slug: string; hour: number; overview: ProjectOverview; checkIn: CheckIn | null; onSaved: (checkIn: CheckIn) => void };

/** Today: the question of the hour or its answer, a memory now and then, and the latest entry. */
function Today({ slug, hour, overview, checkIn, onSaved }: TodayProps) {
  const { doneToday, memory, latestEntry } = overview;
  return (
    <>
      <CheckInCard
        key={slug}
        slug={slug}
        hour={hour}
        checkIn={checkIn}
        doneToday={doneToday}
        nextSteps={latestEntry && sectionOf(latestEntry.content, 'Next Steps')}
        onSaved={onSaved}
      />
      {memory && <MemoryCard slug={slug} memory={memory} />}
      {latestEntry ? <EntryPreview slug={slug} entry={latestEntry} /> : <FirstEntry slug={slug} />}
    </>
  );
}

/** A day gone by: how it went beside its plan and what got done, and what the journal says about it. */
function PastDay({ slug, date }: { slug: string; date: string }) {
  const { version } = useProject();
  const { data, error } = useApi(() => api.projects.day(slug, date), `day:${date}:${version}`);

  if (error) return <LoadError message={error} />;
  if (!data) return <TextSkeleton lines={8} />;
  return (
    <>
      <PastCheckIn slug={slug} checkIn={data.checkIn} done={data.done} />
      {data.entry ? <EntryPreview slug={slug} entry={data.entry} /> : <NothingWritten slug={slug} date={date} />}
    </>
  );
}

const SKY: Record<PartOfDay, LucideIcon> = { morning: Sunrise, afternoon: Sun, evening: Sunset, night: Moon };

/** A greeting for the time of day, with the clock beside it. */
function Welcome({ hour, about }: { hour: number; about: string }) {
  const part = partOfDay(hour);
  const Sky = SKY[part];
  return (
    <div className="mb-9 flex flex-wrap items-start justify-between gap-x-10 gap-y-5 pt-1">
      <div className="min-w-0 flex-1 basis-96">
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Sky size={16} aria-hidden /> {formatFullDay(today())}</p>
        <h2 className="mt-2 font-serif text-5xl leading-none font-semibold tracking-tight">{GREETING[part]}</h2>
        {about && <p className="mt-4 max-w-2xl leading-relaxed whitespace-pre-line text-muted-foreground">{about}</p>}
      </div>
      <Clock />
    </div>
  );
}

function Clock() {
  const minute = useMinute();
  const { time, period } = clockTime(minute);
  return (
    <time dateTime={new Date(minute).toISOString()} className="text-6xl leading-none font-extralight tracking-tight tabular-nums">
      {time}{period && <span className="ml-2 text-xl font-normal tracking-normal text-muted-foreground">{period}</span>}
    </time>
  );
}

type BlockProps = { title: string; link?: { to: string; label: string }; aside?: ReactNode; children: ReactNode };

function Block({ title, link, aside, children }: BlockProps) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-medium">{title}</h2>
        {link && <Link to={link.to} className="text-sm text-muted-foreground transition-colors hover:text-foreground">{link.label}</Link>}
        {aside && <span className="text-sm text-muted-foreground tabular-nums">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function FirstEntry({ slug }: { slug: string }) {
  return (
    <section className="pane border-dashed px-8 py-12">
      <p className="font-serif text-xl">The journal starts with your first day of work</p>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        Connect your coding agent in <Link to={`/${slug}/settings`} className="text-primary hover:underline">Settings</Link> and it writes the entry for you,
        or <Link to={`/${slug}/journal`} className="text-primary hover:underline">write today’s yourself</Link>.
      </p>
    </section>
  );
}

function NothingWritten({ slug, date }: { slug: string; date: string }) {
  return (
    <section className="pane border-dashed px-8 py-10">
      <p className="font-serif text-xl">Nothing written on this day</p>
      <p className="mt-2 text-sm text-muted-foreground">
        You can still <Link to={`/${slug}/journal/${date}`} className="text-primary hover:underline">add an entry for it</Link>.
      </p>
    </section>
  );
}

/** Enough of the entry to know where things stand: its summary, or how the day went and what comes next. */
function EntryPreview({ slug, entry }: { slug: string; entry: JournalEntry }) {
  const next = entry.summary ? null : sectionOf(entry.content, 'Next Steps');
  return (
    <section className="pane px-7 py-8 md:px-10">
      <p className="text-sm text-muted-foreground">{dayName(entry.date)}</p>
      <h2 className="mt-1 font-serif text-3xl leading-none font-semibold tracking-tight">{formatLongDay(entry.date)}</h2>
      {entry.quote && <blockquote className="mt-4 font-serif text-xl leading-snug text-balance text-primary italic">“{entry.quote}”</blockquote>}
      <div className="mt-5">
        <GhostScroll height="max-h-96"><Markdown variant="page">{entry.summary ?? sectionOf(entry.content, 'Overview') ?? withoutEmptySections(entry.content)}</Markdown></GhostScroll>
      </div>
      {next && (
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="mb-2 text-sm font-medium">Next steps</h3>
          <GhostScroll height="max-h-96"><Markdown variant="page">{next}</Markdown></GhostScroll>
        </div>
      )}
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <Link to={`/${slug}/journal/${entry.date}`} className="group inline-flex items-center gap-1.5 text-sm font-medium text-primary">
          Read the full entry <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
        <Byline entry={entry} />
      </div>
    </section>
  );
}
