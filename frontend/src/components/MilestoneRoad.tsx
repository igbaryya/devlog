import { Link } from 'react-router-dom';
import { Flag } from 'lucide-react';
import { ReleaseStatusIcon } from '@/components/ReleaseIcons';
import { VersionChip } from '@/components/ReleaseMenus';
import type { Milestone, Release, ReleaseStatus } from '@/lib/api';
import { formatWindow, liveCount, milestoneState, releasePath, releaseStatusLabel } from '@/lib/milestones';

/** The stretch of road that leads into a stop: travelled up to a live one, being travelled into the one that is built, ahead of the rest. */
const ROAD_INTO: Record<ReleaseStatus, string> = {
  live: 'h-[3px] bg-status-done',
  'in-progress': 'h-[3px] bg-linear-to-r from-status-done/70 to-status-in-progress',
  planned: 'border-t-2 border-dashed border-status-todo/45',
};

/** A soft ring round a stop that is live, or that is being built now. */
const HALO: Record<ReleaseStatus, string> = {
  live: 'ring-4 ring-status-done/15',
  'in-progress': 'ring-4 ring-status-in-progress/20 motion-safe:animate-pulse',
  planned: '',
};

/** Every stop is as wide as the others, so a stretch of road runs from the middle of one to the middle of the next. */
const STOP = 'group relative min-w-36 flex-1 basis-0 px-2 text-center';

/**
 * The way to a milestone's goal: its releases as stops on a road, in the order they are planned, and the goal at the end. Each stop
 * opens its release beside the milestone's page.
 */
export function MilestoneRoad({ slug, milestone }: { slug: string; milestone: Milestone }) {
  return (
    <ol aria-label={`The way to “${milestone.title}”`} className="-mx-2 flex overflow-x-auto pt-5 pb-2">
      {milestone.releases.map((release, i) => (
        <li key={release.id} className={STOP}>
          {i > 0 && <Road className={ROAD_INTO[release.status]} />}
          <Stop slug={slug} milestoneId={milestone.id} release={release} />
        </li>
      ))}
      <li className={STOP}>
        {milestone.releases.length > 0 && <Road className={milestoneState(milestone) === 'reached' ? 'h-[3px] bg-primary' : 'border-t-2 border-dashed border-primary/30'} />}
        <Goal milestone={milestone} />
      </li>
    </ol>
  );
}

/** From the middle of the stop before to the middle of this one, behind both. */
function Road({ className }: { className: string }) {
  return <span aria-hidden className={`absolute top-[0.875rem] right-1/2 -left-1/2 -translate-y-1/2 ${className}`} />;
}

function Stop({ slug, milestoneId, release }: { slug: string; milestoneId: string; release: Release }) {
  const window = formatWindow(release.start, release.end);
  return (
    <Link to={releasePath(slug, milestoneId, release.id)} title={`${release.title}: ${releaseStatusLabel(release.status)}`} className="relative block rounded-xl pb-1 focus-visible:outline-offset-4">
      {release.status === 'in-progress' && <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-semibold tracking-[0.12em] text-status-in-progress uppercase">Now</span>}
      <span className={`relative mx-auto flex size-7 items-center justify-center rounded-full bg-card transition-transform duration-200 ease-settle group-hover:scale-110 ${HALO[release.status]}`}>
        <ReleaseStatusIcon status={release.status} size={24} />
      </span>
      <span className="mt-2.5 block truncate text-sm font-medium transition-colors group-hover:text-primary">{release.title}</span>
      <span className="mt-1 flex min-h-5 flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
        <VersionChip version={release.version} />
        {window && <span className="tabular-nums">{window}</span>}
      </span>
    </Link>
  );
}

/** Where the road ends: a flag, raised once every release is live. */
function Goal({ milestone }: { milestone: Milestone }) {
  const reached = milestoneState(milestone) === 'reached';
  const left = milestone.releases.length - liveCount(milestone);
  const status = reached ? 'Reached' : milestone.releases.length ? `${left} ${left === 1 ? 'release' : 'releases'} to go` : 'No releases yet';
  return (
    <div className="pb-1">
      <span
        className={`relative mx-auto flex size-7 items-center justify-center rounded-full transition-colors ${
          reached ? 'bg-primary text-primary-foreground ring-4 ring-primary/15' : 'border-2 border-dashed border-primary/40 bg-card text-primary'
        }`}
      >
        <Flag size={13} strokeWidth={2.25} aria-hidden />
      </span>
      <span className="mt-2.5 block font-serif text-sm font-semibold text-primary">Goal</span>
      <span className="mt-1 flex min-h-5 items-center justify-center text-xs text-muted-foreground">{status}</span>
    </div>
  );
}
