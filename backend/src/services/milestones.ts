import type { CreateMilestoneInput, CreateReleaseInput, ReleaseStatus, UpdateMilestoneInput, UpdateReleaseInput } from '../schemas/milestones';
import { milestonesFile } from '../storage/paths';
import type { Store } from '../storage/store';
import type { Actor } from '../utils/actor';
import { localDate } from '../utils/dates';
import { badRequest, conflict, notFound } from '../utils/errors';
import { MILESTONE_HISTORY, readHistory, type HistoryEvent } from './history';
import { entryDates } from './journal';
import { inPlannedOrder, milestoneId, parseMilestones, releaseId, renderMilestones, type Milestone, type MilestoneFile, type Release } from './milestonesText';
import { assertFreshText, changeRecords, readRecords, revisionOf, sameTitle, touch, withNote, type Change, type RecordFile } from './records';

/**
 * Where the work is going: a milestone is its goal, the end state, and its releases are the steps there, each with a window, the name
 * it has in production, whether it is live, and its notes. The tasks and bugs in a release name it themselves (releaseWork.ts).
 */

/** `revision` covers the title and the notes: the parts where an overwrite loses words. */
export type ReleaseView = Omit<Release, 'extra'> & { revision: string };
/** `revision` covers the title and the goal. Its releases come in the order they are planned. */
export type MilestoneView = Omit<Milestone, 'extra'> & { revision: string; releases: ReleaseView[] };
/** With what happened to it and to the releases it has. */
export type MilestoneDetails = MilestoneView & { history: HistoryEvent[] };
export type ReleaseDetails = ReleaseView & { history: HistoryEvent[] };
/** As agents see them among the rest: without the release notes, which they read with get_milestone. */
export type MilestoneSummary = Omit<MilestoneView, 'releases'> & { releases: Omit<ReleaseView, 'notes'>[] };

const STATUS_LABEL: Record<ReleaseStatus, string> = {
  planned: 'Planned',
  'in-progress': 'In Progress',
  live: 'Live',
};

const MILESTONES: RecordFile<MilestoneFile> = { path: milestonesFile, parse: parseMilestones, render: renderMilestones, history: MILESTONE_HISTORY };

const readMilestones = (store: Store, slug: string) => readRecords(store, slug, MILESTONES);

const changeMilestones = <T>(store: Store, slug: string, actor: Actor, change: (file: MilestoneFile) => Change<T>) => changeRecords(store, slug, actor, MILESTONES, change);

/** The milestone's and the release's own words, as the revision check reads them. */
const goalText = ({ id, title, goal }: Milestone) => ({ id, title, description: goal });
const notesText = ({ id, title, notes }: Release) => ({ id, title, description: notes });

function toReleaseView(release: Release): ReleaseView {
  const { extra: _extra, ...fields } = release;
  return { ...fields, revision: revisionOf(notesText(release)) };
}

function toView(milestone: Milestone, releases: Release[]): MilestoneView {
  const { extra: _extra, ...fields } = milestone;
  const own = inPlannedOrder(releases.filter((release) => release.milestone === milestone.id));
  return { ...fields, revision: revisionOf(goalText(milestone)), releases: own.map(toReleaseView) };
}

export const toMilestoneSummary = ({ releases, ...milestone }: MilestoneView): MilestoneSummary => ({
  ...milestone,
  releases: releases.map(({ notes: _notes, ...release }) => release),
});

/** Every release is live, so the goal is reached. One without releases still has all of the way to go. */
export const isReached = ({ releases }: Pick<MilestoneView, 'releases'>) => releases.length > 0 && releases.every((release) => release.status === 'live');

function findMilestone(file: MilestoneFile, id: string): Milestone {
  const milestone = file.milestones.find((m) => m.id === id);
  if (!milestone) throw notFound(`Milestone ${id}`);
  return milestone;
}

function findRelease(file: MilestoneFile, id: string): Release {
  const release = file.releases.find((r) => r.id === id);
  if (!release) throw notFound(`Release ${id}`);
  return release;
}

/** A task or a bug can only ship in a release that is there. */
export async function assertReleaseExists(store: Store, slug: string, id: string | null | undefined) {
  if (id) findRelease(await readMilestones(store, slug), id);
}

// ---------------------------------------------------------------------------
// Milestones
// ---------------------------------------------------------------------------

export async function listMilestones(store: Store, slug: string): Promise<MilestoneView[]> {
  const file = await readMilestones(store, slug);
  return file.milestones.map((milestone) => toView(milestone, file.releases));
}

export async function getMilestone(store: Store, slug: string, id: string): Promise<MilestoneDetails> {
  const file = await readMilestones(store, slug);
  const milestone = toView(findMilestone(file, id), file.releases);
  const about = new Set([id, ...milestone.releases.map((release) => release.id)]);
  const history = await readHistory(store, MILESTONE_HISTORY, slug);
  return { ...milestone, history: history.filter((event) => about.has(event.id)) };
}

export async function createMilestone(store: Store, slug: string, input: CreateMilestoneInput, actor: Actor): Promise<MilestoneView> {
  const { allowDuplicate, journal, ...fields } = input;
  const days = await journalDays(store, slug, journal);
  return changeMilestones(store, slug, actor, (file) => {
    if (!allowDuplicate) assertNotDuplicate(file, fields.title);
    const id = milestoneId(slug, file.next);
    const milestone: Milestone = { ...fields, id, journal: days, created: localDate(), updated: new Date().toISOString(), extra: {} };
    file.next += 1;
    file.milestones.push(milestone);
    return { id, events: [`Created “${milestone.title}”`, ...describeDays([], days)], result: toView(milestone, file.releases) };
  });
}

function assertNotDuplicate(file: MilestoneFile, title: string) {
  const twin = file.milestones.find((milestone) => sameTitle(milestone.title, title));
  if (twin) throw conflict(`${twin.id} has the same title. Update it, or set allowDuplicate if this really is another milestone`);
}

export async function updateMilestone(store: Store, slug: string, id: string, input: UpdateMilestoneInput, actor: Actor): Promise<MilestoneView> {
  const { revision, journal, ...patch } = input;
  const days = journal && (await journalDays(store, slug, journal, findMilestone(await readMilestones(store, slug), id).journal));
  return changeMilestones(store, slug, actor, (file) => {
    const milestone = findMilestone(file, id);
    assertFreshText(goalText(milestone), { title: patch.title, description: patch.goal }, revision, actor, 'get_milestone');

    const events = [
      patch.title !== undefined && patch.title !== milestone.title && `Renamed to “${patch.title}”`,
      patch.goal !== undefined && patch.goal !== milestone.goal && (milestone.goal ? 'Edited the goal' : 'Set the goal'),
      ...(days ? describeDays(milestone.journal, days) : []),
    ].filter((text) => text !== false);
    Object.assign(milestone, patch, days && { journal: days });
    if (events.length) touch(milestone);
    return { id, events, result: toView(milestone, file.releases) };
  });
}

/** Each day once and oldest first. A day that is new needs an entry; one attached before stays, even if its entry is gone since. */
async function journalDays(store: Store, slug: string, days: string[], attached: string[] = []): Promise<string[]> {
  const unique = [...new Set(days)].sort();
  const added = unique.filter((day) => !attached.includes(day));
  if (!added.length) return unique;
  const written = new Set(await entryDates(store, slug));
  const missing = added.filter((day) => !written.has(day));
  if (missing.length) throw notFound(`A journal entry for ${missing.join(', ')}`);
  return unique;
}

function describeDays(before: string[], after: string[]): string[] {
  const added = after.filter((day) => !before.includes(day));
  const removed = before.filter((day) => !after.includes(day));
  return [added.length > 0 && `Attached the journal of ${added.join(', ')}`, removed.length > 0 && `Took off the journal of ${removed.join(', ')}`].filter((text) => text !== false);
}

/** Only this file: releaseWork.deleteMilestone also takes the tasks and bugs out of the releases that go with it. */
export function removeMilestone(store: Store, slug: string, id: string, actor: Actor): Promise<{ deleted: string; releases: string[] }> {
  return changeMilestones(store, slug, actor, (file) => {
    const milestone = findMilestone(file, id);
    const releases = file.releases.filter((release) => release.milestone === id);
    file.milestones = file.milestones.filter((m) => m !== milestone);
    file.releases = file.releases.filter((release) => release.milestone !== id);
    const withReleases = releases.length ? ` and its ${releases.length === 1 ? 'release' : 'releases'} ${releases.map((release) => `“${release.title}”`).join(', ')}` : '';
    return { id, events: [`Deleted “${milestone.title}”${withReleases}`], result: { deleted: id, releases: releases.map((release) => release.id) } };
  });
}

// ---------------------------------------------------------------------------
// Releases
// ---------------------------------------------------------------------------

export async function getRelease(store: Store, slug: string, id: string): Promise<ReleaseDetails> {
  const release = findRelease(await readMilestones(store, slug), id);
  const history = await readHistory(store, MILESTONE_HISTORY, slug);
  return { ...toReleaseView(release), history: history.filter((event) => event.id === id) };
}

export async function createRelease(store: Store, slug: string, input: CreateReleaseInput, actor: Actor): Promise<ReleaseView> {
  assertWindow(input.start, input.end);
  return changeMilestones(store, slug, actor, (file) => {
    const milestone = findMilestone(file, input.milestone);
    const id = releaseId(slug, file.nextRelease);
    const now = new Date().toISOString();
    const release: Release = { ...input, id, live: input.status === 'live' ? now : null, created: localDate(), updated: now, extra: {} };
    file.nextRelease += 1;
    file.releases.push(release);
    const named = release.version ? ` (${release.version})` : '';
    return { id, events: [`Created “${release.title}”${named} in “${milestone.title}”, ${STATUS_LABEL[release.status]}`], result: toReleaseView(release) };
  });
}

export async function updateRelease(store: Store, slug: string, id: string, input: UpdateReleaseInput, actor: Actor): Promise<ReleaseView> {
  const { note, revision, ...patch } = input;
  return changeMilestones(store, slug, actor, (file) => {
    const release = findRelease(file, id);
    assertFreshText(notesText(release), { title: patch.title, description: patch.notes }, revision, actor, 'get_milestone');
    assertNoteOnLive(release, patch.status, note, actor);
    assertWindow(patch.start === undefined ? release.start : patch.start, patch.end === undefined ? release.end : patch.end);

    const events = describeChanges(file, release, patch);
    if (patch.status && patch.status !== release.status) release.live = patch.status === 'live' ? new Date().toISOString() : null;
    Object.assign(release, patch);
    if (events.length) touch(release);
    return { id, events: withNote(events, note), result: toReleaseView(release) };
  });
}

/** Live means in production, so an agent says what confirmed that, as it does when it sets a task to done. */
function assertNoteOnLive(release: Release, status: ReleaseStatus | undefined, note: string | undefined, actor: Actor) {
  if (actor.source !== 'mcp' || status !== 'live' || release.status === 'live' || note) return;
  throw badRequest("Say in note what confirmed it is in production, such as the deploy. If it isn't confirmed yet, leave it in-progress");
}

function assertWindow(start: string | null, end: string | null) {
  if (start && end && end < start) throw badRequest(`The window ends on ${end}, before it starts on ${start}`);
}

/** `file` is where a milestone it moves to is found, which also makes sure there is one. */
function describeChanges(file: MilestoneFile, release: Release, patch: Partial<Release>): string[] {
  const changed = <K extends keyof Release>(key: K) => patch[key] !== undefined && patch[key] !== release[key];
  return [
    changed('status') && `Moved from ${STATUS_LABEL[release.status]} to ${STATUS_LABEL[patch.status!]}`,
    changed('version') && (patch.version ? `Set the version to ${patch.version}` : 'Took off the version'),
    changed('start') && (patch.start ? `Set the start to ${patch.start}` : 'Took off the start'),
    changed('end') && (patch.end ? `Set the end to ${patch.end}` : 'Took off the end'),
    changed('milestone') && `Moved to “${findMilestone(file, patch.milestone!).title}”`,
    changed('title') && `Renamed to “${patch.title}”`,
    changed('notes') && (release.notes ? 'Edited the release notes' : 'Wrote the release notes'),
  ].filter((text) => text !== false);
}

/** Only this file: releaseWork.deleteRelease also takes its tasks and bugs out of it. The line goes into its milestone's history, where it was shown. */
export function removeRelease(store: Store, slug: string, id: string, actor: Actor): Promise<{ deleted: string }> {
  return changeMilestones(store, slug, actor, (file) => {
    const release = findRelease(file, id);
    file.releases = file.releases.filter((r) => r !== release);
    return { id: release.milestone, events: [`Deleted the release “${release.title}”`], result: { deleted: id } };
  });
}
