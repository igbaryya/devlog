import { useState } from 'react';
import { Link } from 'react-router-dom';
import { History } from 'lucide-react';
import { Button } from 'glisse';
import { Popover } from '@/components/Popover';
import { LoadError } from '@/components/Skeleton';
import { useApi } from '@/hooks/useApi';
import { useProject } from '@/hooks/useProject';
import { api, type Activity } from '@/lib/api';
import { releasePath } from '@/lib/milestones';
import { closePopover } from '@/lib/popover';
import { actorLabel } from '@/lib/tasks';
import { formatDateTime, formatShortDay, timeAgo } from '@/lib/time';

/** What happened lately in the project, behind a button on the bar. Read each time it opens. */
export function ActivityButton() {
  const [openings, setOpenings] = useState(0);
  return (
    <Popover label="Recent activity" role="dialog" onOpen={() => setOpenings((n) => n + 1)} trigger={<Button size="md" icon={<History />} />}>
      <div className="w-96 max-w-[calc(100vw-3.5rem)]">
        <h2 className="px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">Recent activity</h2>
        {openings > 0 && <RecentActivity opening={openings} />}
      </div>
    </Popover>
  );
}

function RecentActivity({ opening }: { opening: number }) {
  const { project, version } = useProject();
  const { data, error } = useApi(() => api.projects.activity(project.slug), `activity:${version}:${opening}`);

  if (error) return <LoadError message={error} />;
  if (!data) return null;
  if (!data.length) return <p className="px-2.5 pb-2 text-sm text-muted-foreground">What you and your agents do shows up here.</p>;
  return (
    <ol>
      {data.map((event, i) => <li key={`${event.at}-${i}`}><ActivityLink slug={project.slug} event={event} /></li>)}
    </ol>
  );
}

/** Where something that happened is: on its task, its bug, its release or milestone, or its day. A release deleted since has no milestone. */
function activityLink(slug: string, { taskId, bugId, milestoneId, releaseId, date }: Activity): string {
  if (taskId) return `/${slug}/tasks?task=${taskId}`;
  if (bugId) return `/${slug}/bugs?bug=${bugId}`;
  if (milestoneId) return releaseId ? releasePath(slug, milestoneId, releaseId) : `/${slug}/milestones/${milestoneId}`;
  if (releaseId) return `/${slug}/milestones`;
  return `/${slug}/journal/${date}`;
}

function ActivityLink({ slug, event }: { slug: string; event: Activity }) {
  return (
    <Link
      to={activityLink(slug, event)}
      onClick={(e) => closePopover(e.currentTarget)}
      className="block rounded-[10px] px-2.5 py-2 text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
    >
      <span className="block leading-snug break-words">{event.text}</span>
      <span className="mt-1 flex items-baseline gap-2 text-xs text-muted-foreground" title={formatDateTime(event.at)}>
        <span className="font-mono text-[11px]">{event.taskId ?? event.bugId ?? event.releaseId ?? event.milestoneId ?? formatShortDay(event.date!)}</span>
        {actorLabel(event.actor)}, {timeAgo(event.at)}
      </span>
    </Link>
  );
}
