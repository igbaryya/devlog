import { beforeEach, describe, expect, it } from 'vitest';
import { createBugSchema } from '../schemas/bugs';
import { createMilestoneSchema, createReleaseSchema, updateMilestoneSchema } from '../schemas/milestones';
import { createTaskSchema } from '../schemas/tasks';
import { bugsFile, milestonesFile, tasksFile } from '../storage/paths';
import type { Store } from '../storage/store';
import { storeWithProject } from '../test/helpers';
import { agentActor, uiActor } from '../utils/actor';
import { getActivity } from './activity';
import { createBug, getBug, updateBug } from './bugs';
import { getContext } from './context';
import { saveEntry } from './journal';
import { createMilestone, createRelease, getMilestone, getRelease, isReached, listMilestones, updateMilestone, updateRelease } from './milestones';
import { deleteMilestone, deleteRelease, getMilestoneWithWork } from './releaseWork';
import { createTask, getTask, updateTask } from './tasks';

const agent = agentActor('claude-code');

describe('milestones', () => {
  let store: Store;

  const milestone = (title = 'Self-serve checkout', fields = {}, actor = uiActor) => createMilestone(store, 'devlog', createMilestoneSchema.parse({ title, ...fields }), actor);
  const release = (title: string, fields = {}, actor = uiActor) => createRelease(store, 'devlog', createReleaseSchema.parse({ milestone: 'ms_devlog-1', title, ...fields }), actor);
  const task = (title: string, fields = {}) => createTask(store, 'devlog', createTaskSchema.parse({ title, ...fields }), uiActor);
  const bug = (title: string, fields = {}) => createBug(store, 'devlog', createBugSchema.parse({ title, ...fields }), uiActor);
  const write = (date: string) => saveEntry(store, 'devlog', date, { content: '## Overview\n\nA day.', baseContent: '' }, uiActor);

  beforeEach(async () => {
    store = await storeWithProject();
  });

  it('keeps milestones and their releases in one file, each numbered by the project and never twice', async () => {
    await milestone();
    await release('Cart');
    await release('Payments');
    await deleteRelease(store, 'devlog', 'rel_devlog-2', uiActor);
    expect((await release('Onboarding')).id).toBe('rel_devlog-3');
    expect(await store.read(milestonesFile('devlog'))).toContain('next_release: 4');
    expect((await milestone('Teams')).id).toBe('ms_devlog-2');
  });

  it('lists the releases of a milestone in the order they are planned', async () => {
    await milestone();
    await release('Onboarding');
    await release('Payments', { start: '2026-12-15', end: '2026-12-31' });
    await release('Cart', { start: '2026-12-01', end: '2026-12-14' });
    expect((await listMilestones(store, 'devlog'))[0].releases.map((r) => r.title)).toEqual(['Cart', 'Payments', 'Onboarding']);
  });

  it('refuses a release in a milestone that is not there, or a window that ends before it starts', async () => {
    await expect(release('Cart')).rejects.toThrow('Milestone ms_devlog-1 not found');
    await milestone();
    await expect(release('Cart', { start: '2026-12-14', end: '2026-12-01' })).rejects.toThrow('ends on 2026-12-01, before it starts on 2026-12-14');
    await release('Cart', { start: '2026-12-01' });
    await expect(updateRelease(store, 'devlog', 'rel_devlog-1', { end: '2026-11-30' }, uiActor)).rejects.toThrow('before it starts');
  });

  it('keeps when a release went live, makes an agent say what confirmed it, and clears it when it is taken back', async () => {
    await milestone();
    await release('Cart', { status: 'in-progress' });
    await expect(updateRelease(store, 'devlog', 'rel_devlog-1', { status: 'live' }, agent)).rejects.toThrow('what confirmed it is in production');
    const live = await updateRelease(store, 'devlog', 'rel_devlog-1', { status: 'live', version: 'v2.3.0', note: 'Deployed to production with Hive' }, agent);
    expect(live.live).not.toBeNull();
    expect((await getRelease(store, 'devlog', 'rel_devlog-1')).history.slice(0, 2)).toMatchObject([
      { actor: 'claude-code', text: 'Set the version to v2.3.0' },
      { actor: 'claude-code', text: 'Moved from In Progress to Live: Deployed to production with Hive' },
    ]);
    expect((await updateRelease(store, 'devlog', 'rel_devlog-1', { status: 'in-progress' }, uiActor)).live).toBeNull();
  });

  it('counts the goal as reached once every release is live, and tells agents only about the ones ahead', async () => {
    await milestone();
    await milestone('Teams');
    await release('Cart', { status: 'live' });
    const [checkout, teams] = await listMilestones(store, 'devlog');
    expect([isReached(checkout), isReached(teams)]).toEqual([true, false]);
    const { milestones } = await getContext(store, 'devlog');
    expect(milestones).toMatchObject([{ id: 'ms_devlog-2', title: 'Teams', releases: [] }]);
  });

  it('gives agents the releases without their notes in context, and with them and their work in get_milestone', async () => {
    await milestone();
    await release('Cart', { notes: 'Carts survive a restart.' });
    await task('Keep carts', { release: 'rel_devlog-1' });
    await bug('Cart empties on reload', { release: 'rel_devlog-1', severity: 'high' });
    expect((await getContext(store, 'devlog')).milestones[0].releases[0]).not.toHaveProperty('notes');
    expect((await getMilestoneWithWork(store, 'devlog', 'ms_devlog-1')).releases).toMatchObject([
      { id: 'rel_devlog-1', notes: 'Carts survive a restart.', tasks: [{ id: 'DEV-001', title: 'Keep carts', status: 'todo' }], bugs: [{ id: 'bug_devlog-1', severity: 'high' }] },
    ]);
  });

  it('puts tasks and bugs in a release only when it is there, and keeps that in their history', async () => {
    await milestone();
    await release('Cart');
    await expect(task('Keep carts', { release: 'rel_devlog-9' })).rejects.toThrow('Release rel_devlog-9 not found');
    await task('Keep carts');
    await updateTask(store, 'devlog', 'DEV-001', { release: 'rel_devlog-1' }, agent);
    await updateTask(store, 'devlog', 'DEV-001', { release: null }, agent);
    expect((await getTask(store, 'devlog', 'DEV-001')).history.map((e) => e.text).slice(0, 2)).toEqual(['Took it out of the release rel_devlog-1', 'Put it in the release rel_devlog-1']);

    await bug('Cart empties on reload');
    await expect(updateBug(store, 'devlog', 'bug_devlog-1', { release: 'rel_devlog-2' }, agent)).rejects.toThrow('Release rel_devlog-2 not found');
    expect((await updateBug(store, 'devlog', 'bug_devlog-1', { release: 'rel_devlog-1' }, agent)).release).toBe('rel_devlog-1');
  });

  it('takes the tasks and bugs out of a release that is deleted, without a line in their history', async () => {
    await milestone();
    await release('Cart');
    await release('Payments');
    await task('Keep carts', { release: 'rel_devlog-1' });
    await task('Take cards', { release: 'rel_devlog-2' });
    await bug('Cart empties on reload', { release: 'rel_devlog-1' });

    await deleteRelease(store, 'devlog', 'rel_devlog-1', uiActor);
    expect((await getTask(store, 'devlog', 'DEV-001'))).toMatchObject({ release: null, history: [{ text: 'Created “Keep carts” in Todo' }] });
    expect((await getTask(store, 'devlog', 'DEV-002')).release).toBe('rel_devlog-2');
    expect((await getBug(store, 'devlog', 'bug_devlog-1')).release).toBeNull();
    expect((await getMilestone(store, 'devlog', 'ms_devlog-1')).history[0].text).toBe('Deleted the release “Cart”');
  });

  it('deletes a milestone with its releases, and leaves the tasks and bugs files alone when none were in them', async () => {
    await milestone();
    await release('Cart');
    expect(await deleteMilestone(store, 'devlog', 'ms_devlog-1', uiActor)).toEqual({ deleted: 'ms_devlog-1', releases: ['rel_devlog-1'] });
    expect(await listMilestones(store, 'devlog')).toEqual([]);
    expect([await store.read(tasksFile('devlog')), await store.read(bugsFile('devlog'))]).toEqual([null, null]);
  });

  it('attaches journal days that have an entry, each once and oldest first, and keeps one whose entry is gone since', async () => {
    await write('2026-12-04');
    await write('2026-12-09');
    await milestone('Self-serve checkout', { journal: ['2026-12-09'] });
    await expect(updateMilestone(store, 'devlog', 'ms_devlog-1', updateMilestoneSchema.parse({ journal: ['2026-12-05'] }), agent)).rejects.toThrow('A journal entry for 2026-12-05 not found');
    const attached = await updateMilestone(store, 'devlog', 'ms_devlog-1', updateMilestoneSchema.parse({ journal: ['2026-12-09', '2026-12-04', '2026-12-04'] }), agent);
    expect(attached.journal).toEqual(['2026-12-04', '2026-12-09']);
    expect((await getMilestone(store, 'devlog', 'ms_devlog-1')).history.map((e) => e.text)).toEqual(['Attached the journal of 2026-12-04', 'Attached the journal of 2026-12-09', 'Created “Self-serve checkout”']);

    await store.write('projects/devlog/journal/2026-12-09.md', '');
    await store.move('projects/devlog/journal/2026-12-09.md', 'trash/2026-12-09.md');
    expect((await updateMilestone(store, 'devlog', 'ms_devlog-1', { journal: ['2026-12-09'] }, agent)).journal).toEqual(['2026-12-09']);
  });

  it('does not overwrite a goal or release notes that changed since they were read', async () => {
    const { revision } = await milestone('Checkout', { goal: 'v1' });
    await updateMilestone(store, 'devlog', 'ms_devlog-1', { goal: 'mine', revision }, uiActor);
    await expect(updateMilestone(store, 'devlog', 'ms_devlog-1', { goal: 'theirs', revision }, agent)).rejects.toThrow('changed since');
    await expect(updateMilestone(store, 'devlog', 'ms_devlog-1', { goal: 'theirs' }, agent)).rejects.toThrow('get_milestone first');

    await release('Cart');
    await expect(updateRelease(store, 'devlog', 'rel_devlog-1', { notes: 'Carts survive a restart.' }, agent)).rejects.toThrow('get_milestone first');
  });

  it('refuses a second milestone with the same title', async () => {
    await milestone();
    await expect(milestone('self-serve CHECKOUT', {}, agent)).rejects.toThrow('ms_devlog-1 has the same title');
  });

  it('shows releases in what happened lately, with the milestone they are in', async () => {
    await milestone();
    await release('Cart', {}, agent);
    expect(await getActivity(store, 'devlog')).toContainEqual(
      expect.objectContaining({ releaseId: 'rel_devlog-1', milestoneId: 'ms_devlog-1', taskId: null, actor: 'claude-code', text: 'Created “Cart” in “Self-serve checkout”, Planned' })
    );
  });
});
