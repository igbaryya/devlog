import { Link } from 'react-router-dom';
import { MilestoneRoad } from '@/components/MilestoneRoad';
import type { Milestone, Task } from '@/lib/api';
import { formatWindow, goalExcerpt, liveCount, MILESTONE_STATE_LABEL, milestoneState, spanOf, tasksOf, type MilestoneState } from '@/lib/milestones';

const STATE_CLASS: Record<MilestoneState, string> = {
  reached: 'bg-primary text-primary-foreground',
  'under-way': 'bg-status-in-progress/14 text-status-in-progress',
  ahead: 'bg-status-todo/12 text-status-todo',
};

/** Reached, under way, or still ahead. */
export function MilestoneStateBadge({ milestone }: { milestone: Milestone }) {
  const state = milestoneState(milestone);
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium tracking-wide ${STATE_CLASS[state]}`}>{MILESTONE_STATE_LABEL[state]}</span>;
}

/** What a milestone's releases span, as a window: "Dec 1 – Feb 14". */
export function MilestoneWindow({ milestone }: { milestone: Milestone }) {
  const { start, end } = spanOf(milestone.releases);
  const window = formatWindow(start, end);
  return window && <span className="tabular-nums">{window}</span>;
}

/** Every milestone of the project, each with its goal and the way there. */
export function MilestoneList({ slug, milestones, tasks }: { slug: string; milestones: Milestone[]; tasks: Task[] }) {
  return (
    <div className="space-y-5">
      {milestones.map((milestone) => <MilestoneCard key={milestone.id} slug={slug} milestone={milestone} tasks={tasks} />)}
    </div>
  );
}

function MilestoneCard({ slug, milestone, tasks }: { slug: string; milestone: Milestone; tasks: Task[] }) {
  const goal = goalExcerpt(milestone.goal);
  return (
    <article className="pane px-7 pt-6 pb-5 md:px-9">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <MilestoneStateBadge milestone={milestone} />
        <span className="font-mono text-[11px]">{milestone.id}</span>
        <MilestoneWindow milestone={milestone} />
      </div>
      <h2 className="mt-3 font-serif text-2xl leading-tight font-semibold tracking-tight">
        <Link to={`/${slug}/milestones/${milestone.id}`} className="transition-colors hover:text-primary">{milestone.title}</Link>
      </h2>
      {goal && <p className="mt-2 line-clamp-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">{goal}</p>}
      <div className="mt-4"><MilestoneRoad slug={slug} milestone={milestone} /></div>
      <Footer milestone={milestone} tasks={tasks} />
    </article>
  );
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Footer({ milestone, tasks }: { milestone: Milestone; tasks: Task[] }) {
  const work = tasksOf(milestone, tasks);
  const done = work.filter((task) => task.status === 'done').length;
  return (
    <footer className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-4 text-xs text-muted-foreground tabular-nums">
      <span>{liveCount(milestone)} of {count(milestone.releases.length, 'release', 'releases')} live</span>
      {work.length > 0 && <span>{done} of {count(work.length, 'task', 'tasks')} done</span>}
      {milestone.journal.length > 0 && <span>{count(milestone.journal.length, 'day', 'days')} in the journal</span>}
    </footer>
  );
}
