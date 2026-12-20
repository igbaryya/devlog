import type { Bug, Milestone, Release, ReleaseStatus, Task } from '@/lib/api';
import { formatShortDay, fromDay, toDay, today } from '@/lib/time';

/** In the order a release moves through them. */
export const RELEASE_STATUSES: { value: ReleaseStatus; label: string }[] = [
  { value: 'planned', label: 'Planned' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'live', label: 'Live' },
];

export const releaseStatusLabel = (status: ReleaseStatus) => RELEASE_STATUSES.find((s) => s.value === status)!.label;

/** Where a milestone stands as a whole: every release live, some started or live, or all of the way still to go. */
export type MilestoneState = 'reached' | 'under-way' | 'ahead';

export const MILESTONE_STATE_LABEL: Record<MilestoneState, string> = { reached: 'Reached', 'under-way': 'Under way', ahead: 'Ahead' };

export function milestoneState({ releases }: Pick<Milestone, 'releases'>): MilestoneState {
  if (releases.length && releases.every((release) => release.status === 'live')) return 'reached';
  return releases.some((release) => release.status !== 'planned') ? 'under-way' : 'ahead';
}

export const liveCount = ({ releases }: Pick<Milestone, 'releases'>) => releases.filter((release) => release.status === 'live').length;

/** The goal's first paragraph as plain text, for a card: links keep their words, and Markdown's marks go. */
export const goalExcerpt = (goal: string) =>
  goal
    .trim()
    .split(/\n\s*\n/)[0]
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+|^#+\s*|^>\s*/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s*\n\s*/g, ' ');

/** From the first day of its first window to the last day of its last. */
export function spanOf(releases: Release[]): { start: string | null; end: string | null } {
  const starts = releases.flatMap((release) => release.start ?? []).sort();
  const ends = releases.flatMap((release) => release.end ?? []).sort();
  return { start: starts[0] ?? null, end: ends.at(-1) ?? null };
}

/** "Dec 1 – Dec 14", "From Dec 15", "Until Dec 31", or null without either. */
export function formatWindow(start: string | null, end: string | null): string | null {
  if (start && end) return `${formatShortDay(start)} – ${formatShortDay(end)}`;
  if (start) return `From ${formatShortDay(start)}`;
  return end ? `Until ${formatShortDay(end)}` : null;
}

const DAY_MS = 86_400_000;
/** Whole days from one calendar day to another; rounded, as a day that changes the clock is an hour longer or shorter. */
const daysBetween = (from: string, to: string) => Math.round((fromDay(to).getTime() - fromDay(from).getTime()) / DAY_MS);
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** Where a release stands against its window, in a few words; `late` when the window says it should be further along. */
export type Timing = { text: string; tone: 'live' | 'late' | 'on-time' };

export function releaseTiming({ status, start, end, live }: Release, now = today()): Timing | null {
  if (status === 'live') return { text: live ? `Live since ${formatShortDay(toDay(new Date(live)))}` : 'Live', tone: 'live' };
  if (end && end < now) return { text: `${days(daysBetween(end, now))} late`, tone: 'late' };
  if (status === 'planned' && start) {
    if (start > now) return { text: `Starts in ${days(daysBetween(now, start))}`, tone: 'on-time' };
    return start === now ? { text: 'Starts today', tone: 'on-time' } : { text: `Was to start ${formatShortDay(start)}`, tone: 'late' };
  }
  if (!end) return null;
  return end === now ? { text: 'Due today', tone: 'on-time' } : { text: `${days(daysBetween(now, end))} left`, tone: 'on-time' };
}

/** The tasks and bugs in a release, in the order of their lists. */
export type ReleaseWork = { tasks: Task[]; bugs: Bug[] };

export const workIn = (releaseId: string, tasks: Task[], bugs: Bug[]): ReleaseWork => ({
  tasks: tasks.filter((task) => task.release === releaseId),
  bugs: bugs.filter((bug) => bug.release === releaseId),
});

/** All the tasks in a milestone's releases. */
export const tasksOf = ({ releases }: Pick<Milestone, 'releases'>, tasks: Task[]) => tasks.filter((task) => releases.some((release) => release.id === task.release));

/** Finished: done tasks, and bugs whose fix is in. */
export function shipped({ tasks, bugs }: ReleaseWork): ReleaseWork {
  return { tasks: tasks.filter((task) => task.status === 'done'), bugs: bugs.filter((bug) => bug.status === 'fixed' || bug.status === 'verified') };
}

/** One line for each change, in the changelog's own words, or the title of one that has no changelog. */
const changes = (items: (Task | Bug)[]) => [...new Set(items.flatMap((item) => (item.changelog.length ? item.changelog.map((entry) => entry.text) : [item.title])))].map((text) => `- ${text}`);

/** A first draft of a release's notes, from what its finished work changed: what is new, then what was fixed. Empty while nothing is finished. */
export function draftNotes(work: ReleaseWork): string {
  const { tasks, bugs } = shipped(work);
  return [tasks.length > 0 && `## What’s new\n\n${changes(tasks).join('\n')}`, bugs.length > 0 && `## Fixed\n\n${changes(bugs).join('\n')}`].filter(Boolean).join('\n\n');
}

/** A milestone's page, with a release open beside it. */
export const releasePath = (slug: string, milestoneId: string, releaseId: string) => `/${slug}/milestones/${milestoneId}?release=${releaseId}`;

/** The release with the milestone it is a step toward, or null for one that isn't there. */
export function findRelease(milestones: Milestone[], id: string | null): { milestone: Milestone; release: Release } | null {
  for (const milestone of milestones) {
    const release = milestone.releases.find((r) => r.id === id);
    if (release) return { milestone, release };
  }
  return null;
}

/** The day the last of its releases went live, for one that is reached. */
const reachedOn = ({ releases }: Pick<Milestone, 'releases'>) => releases.map((release) => (release.live ? toDay(new Date(release.live)) : '')).sort().at(-1) ?? null;

/** Days with an entry that fall in the milestone's span and aren't attached yet, newest first. The span runs on to today until it is reached. */
export function suggestedDays(milestone: Milestone, written: string[], now = today()): string[] {
  const { start } = spanOf(milestone.releases);
  if (!start) return [];
  const until = (milestoneState(milestone) === 'reached' && reachedOn(milestone)) || now;
  return written.filter((day) => day >= start && day <= until && !milestone.journal.includes(day)).sort().reverse();
}
