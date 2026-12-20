import type { Store } from '../storage/store';
import type { Actor } from '../utils/actor';
import { leaveReleases as bugsLeave, listBugs, type BugView } from './bugs';
import { getMilestone, removeMilestone, removeRelease, type MilestoneDetails, type ReleaseView } from './milestones';
import { leaveReleases as tasksLeave, listTasks, type TaskView } from './tasks';

/**
 * What ships in each release: the tasks and bugs that name it. The link is kept on them, so milestones.ts doesn't read them;
 * what needs both sides is here.
 */

type ShippedTask = Pick<TaskView, 'id' | 'title' | 'status'>;
type ShippedBug = Pick<BugView, 'id' | 'title' | 'status' | 'severity'>;
export type ReleaseWithWork = ReleaseView & { tasks: ShippedTask[]; bugs: ShippedBug[] };
export type MilestoneWithWork = Omit<MilestoneDetails, 'releases'> & { releases: ReleaseWithWork[] };

/** A milestone as agents read it: each release with the tasks and bugs in it, enough to write its notes from. */
export async function getMilestoneWithWork(store: Store, slug: string, id: string): Promise<MilestoneWithWork> {
  const [milestone, tasks, bugs] = await Promise.all([getMilestone(store, slug, id), listTasks(store, slug), listBugs(store, slug)]);
  return {
    ...milestone,
    releases: milestone.releases.map((release) => ({
      ...release,
      tasks: tasks.filter((task) => task.release === release.id).map(({ id: taskId, title, status }) => ({ id: taskId, title, status })),
      bugs: bugs.filter((bug) => bug.release === release.id).map(({ id: bugId, title, status, severity }) => ({ id: bugId, title, status, severity })),
    })),
  };
}

/** Its tasks and bugs stay, in no release. */
export async function deleteRelease(store: Store, slug: string, id: string, actor: Actor): Promise<{ deleted: string }> {
  const deleted = await removeRelease(store, slug, id, actor);
  await takeOutOf(store, slug, [id], actor);
  return deleted;
}

/** Its releases go with it, and their tasks and bugs stay, in no release. */
export async function deleteMilestone(store: Store, slug: string, id: string, actor: Actor): Promise<{ deleted: string; releases: string[] }> {
  const deleted = await removeMilestone(store, slug, id, actor);
  await takeOutOf(store, slug, deleted.releases, actor);
  return deleted;
}

/** Writes the tasks or the bugs only when some were in those releases, so a project without them gets no file for them. */
async function takeOutOf(store: Store, slug: string, releaseIds: string[], actor: Actor) {
  const [tasks, bugs] = await Promise.all([listTasks(store, slug), listBugs(store, slug)]);
  const inThem = ({ release }: { release: string | null }) => release !== null && releaseIds.includes(release);
  await Promise.all([tasks.some(inThem) && tasksLeave(store, slug, releaseIds, actor), bugs.some(inThem) && bugsLeave(store, slug, releaseIds, actor)]);
}
