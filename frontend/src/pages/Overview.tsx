import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Byline } from '@/components/Byline';
import { Markdown } from '@/components/Markdown';
import { LoadError, TextSkeleton } from '@/components/Skeleton';
import { StatusIcon } from '@/components/TaskIcons';
import { DueDate, SubtaskCount } from '@/components/TaskMeta';
import { TaskProgress } from '@/components/TaskProgress';
import { useApi } from '@/hooks/useApi';
import { useProject } from '@/hooks/useProject';
import { api, type Activity, type JournalEntry, type Task } from '@/lib/api';
import { sectionOf, withoutEmptySections } from '@/lib/journal';
import { actorLabel } from '@/lib/tasks';
import { dayName, formatDateTime, formatLongDay, formatShortDay, timeAgo } from '@/lib/time';

export function Overview() {
  const { project, version } = useProject();
  const { data, error } = useApi(() => api.projects.overview(project.slug), `overview:${version}`);

  return (
    <div className="mx-auto max-w-6xl animate-rise space-y-10 p-6 md:p-10">
      <title>{project.name}</title>
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
        {project.description && <p className="mt-2 max-w-2xl leading-relaxed whitespace-pre-line text-muted-foreground">{project.description}</p>}
      </header>
      {error && <LoadError message={error} />}
      {!data && !error && <TextSkeleton lines={8} />}
      {data && (
        <div className="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-10">
            <LatestEntry slug={project.slug} entry={data.latestEntry} />
            <RecentActivity slug={project.slug} activity={data.activity} />
          </div>
          <div className="space-y-10">
            <Block title="Progress"><TaskProgress counts={data.counts} /></Block>
            <Block title="Active" link={{ to: `/${project.slug}/tasks`, label: 'All tasks' }}>
              <TaskLinks slug={project.slug} tasks={data.active} empty="Nothing in progress right now." />
            </Block>
            <Block title="Recently completed">
              <TaskLinks slug={project.slug} tasks={data.recentlyDone} empty="Finished tasks show up here." />
            </Block>
          </div>
        </div>
      )}
    </div>
  );
}

function Block({ title, link, children }: { title: string; link?: { to: string; label: string }; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-medium">{title}</h2>
        {link && <Link to={link.to} className="text-sm text-muted-foreground transition-colors hover:text-foreground">{link.label}</Link>}
      </div>
      {children}
    </section>
  );
}

/** Enough of the entry to know where things stand: how the day went, and what comes next. */
function LatestEntry({ slug, entry }: { slug: string; entry: JournalEntry | null }) {
  if (!entry) {
    return (
      <section className="rounded-2xl border border-dashed border-input px-8 py-12">
        <p className="font-serif text-xl">The journal starts with your first day of work</p>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Connect your coding agent in <Link to={`/${slug}/settings`} className="text-primary hover:underline">Settings</Link> and it writes the entry for you,
          or <Link to={`/${slug}/journal`} className="text-primary hover:underline">write today’s yourself</Link>.
        </p>
      </section>
    );
  }
  const next = sectionOf(entry.content, 'Next Steps');
  return (
    <section className="rounded-2xl border border-border bg-card px-7 py-8 shadow-card md:px-10">
      <p className="text-sm text-muted-foreground">{dayName(entry.date)}</p>
      <h2 className="mt-1 mb-5 font-serif text-3xl leading-none font-semibold tracking-tight">{formatLongDay(entry.date)}</h2>
      <Markdown variant="page">{sectionOf(entry.content, 'Overview') ?? withoutEmptySections(entry.content)}</Markdown>
      {next && (
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="mb-2 text-sm font-medium">Next steps</h3>
          <Markdown variant="page">{next}</Markdown>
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

function TaskLinks({ slug, tasks, empty }: { slug: string; tasks: Task[]; empty: string }) {
  if (!tasks.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="-mx-2">
      {tasks.map((task) => (
        <li key={task.id}>
          <Link to={`/${slug}/tasks?task=${task.id}`} className="flex gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-muted">
            <span className="mt-0.5"><StatusIcon status={task.status} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm leading-snug break-words">{task.title}</span>
              <span className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="font-mono text-[11px]">{task.id}</span>
                {task.completed ? <span>{timeAgo(task.completed)}</span> : <><DueDate task={task} /><SubtaskCount task={task} /></>}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RecentActivity({ slug, activity }: { slug: string; activity: Activity[] }) {
  if (!activity.length) return null;
  return (
    <Block title="Recent activity">
      <ol>
        {activity.map((event, i) => (
          <li key={`${event.at}-${i}`} className="flex items-baseline gap-4 border-b border-border/70 py-2.5 text-sm last:border-b-0">
            <span className="min-w-0 flex-1 break-words">
              <Link
                to={event.taskId ? `/${slug}/tasks?task=${event.taskId}` : `/${slug}/journal/${event.date}`}
                className="mr-2 font-mono text-xs text-muted-foreground transition-colors hover:text-primary"
              >
                {event.taskId ?? formatShortDay(event.date!)}
              </Link>
              {event.text}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground" title={formatDateTime(event.at)}>{actorLabel(event.actor)}, {timeAgo(event.at)}</span>
          </li>
        ))}
      </ol>
    </Block>
  );
}
