import { beforeEach, describe, expect, it } from 'vitest';
import { createBugSchema, listBugsSchema, updateBugSchema } from '../schemas/bugs';
import { createChangelogEntrySchema } from '../schemas/records';
import { createTaskSchema } from '../schemas/tasks';
import { bugsFile } from '../storage/paths';
import type { Store } from '../storage/store';
import { storeWithProject } from '../test/helpers';
import { agentActor, uiActor } from '../utils/actor';
import { getActivity } from './activity';
import {
  createBug,
  createBugChangelogEntry,
  deleteBug,
  deleteBugChangelogEntry,
  getBug,
  isOpenBug,
  listBugs,
  updateBug,
  updateBugChangelogEntry,
} from './bugs';
import { createTask } from './tasks';

const agent = agentActor('claude-code');

describe('bugs', () => {
  let store: Store;

  const report = (title: string, fields = {}, actor = uiActor) => createBug(store, 'devlog', createBugSchema.parse({ title, ...fields }), actor);
  const ids = async () => (await listBugs(store, 'devlog')).map((b) => b.id);

  beforeEach(async () => {
    store = await storeWithProject();
  });

  it('numbers bugs by the project, also when they are reported at the same time', async () => {
    await Promise.all(Array.from({ length: 12 }, (_, i) => report(`Bug ${i}`)));
    expect(await ids()).toEqual(Array.from({ length: 12 }, (_, i) => `bug_devlog-${i + 1}`));
  });

  it('keeps them in a file of their own, beside the tasks', async () => {
    await report('Search finds nothing for typos', { severity: 'high', description: '1. Type "kindel"\n2. Nothing is found' });
    expect(await store.read(bugsFile('devlog'))).toContain('id: bug_devlog-1\ntitle: Search finds nothing for typos\nstatus: open\nseverity: high');
    expect(await listBugs(store, 'devlog')).toMatchObject([{ status: 'open', severity: 'high', task: null, resolved: null, description: '1. Type "kindel"\n2. Nothing is found' }]);
  });

  it('never reuses the ID of a deleted bug or changelog entry', async () => {
    await report('First');
    await report('Second');
    await createBugChangelogEntry(store, 'devlog', 'bug_devlog-2', createChangelogEntrySchema.parse({ text: 'a' }), uiActor);
    await deleteBugChangelogEntry(store, 'devlog', 'bug_devlog-2', 'bug_devlog-2_c1', uiActor);
    expect((await createBugChangelogEntry(store, 'devlog', 'bug_devlog-2', createChangelogEntrySchema.parse({ text: 'b' }), uiActor)).changelog[0].id).toBe('bug_devlog-2_c2');

    await deleteBug(store, 'devlog', 'bug_devlog-2', uiActor);
    expect((await report('Third')).id).toBe('bug_devlog-3');
  });

  it('refuses a second bug with the same title', async () => {
    await report('Timer stops on iPhone');
    await expect(report('timer stops on iPhone!', {}, agent)).rejects.toThrow('bug_devlog-1 (Open) has the same title');
    expect((await report('Timer stops on iPhone', { allowDuplicate: true })).id).toBe('bug_devlog-2');
  });

  it('belongs to a task only when the task is there', async () => {
    await createTask(store, 'devlog', createTaskSchema.parse({ title: 'Build search' }), uiActor);
    expect((await report('Search is slow', { task: 'DEV-001' })).task).toBe('DEV-001');
    await expect(report('Search crashes', { task: 'DEV-002' })).rejects.toThrow('Task DEV-002 not found');
    await updateBug(store, 'devlog', 'bug_devlog-1', { task: null }, uiActor);
    expect((await getBug(store, 'devlog', 'bug_devlog-1')).history[0].text).toBe('Unlinked it from DEV-001');
  });

  it('keeps when it was first resolved, and clears that when it is reopened', async () => {
    await report('Export is empty');
    const fixed = await updateBug(store, 'devlog', 'bug_devlog-1', { status: 'fixed' }, agent);
    expect(fixed.resolved).not.toBeNull();
    expect((await updateBug(store, 'devlog', 'bug_devlog-1', { status: 'verified' }, uiActor)).resolved).toBe(fixed.resolved);
    expect((await updateBug(store, 'devlog', 'bug_devlog-1', { status: 'open' }, uiActor)).resolved).toBeNull();
  });

  it('makes an agent say why it closes a bug', async () => {
    await report('Export is empty');
    await expect(updateBug(store, 'devlog', 'bug_devlog-1', { status: 'verified' }, agent)).rejects.toThrow('what confirmed that the fix works');
    await expect(updateBug(store, 'devlog', 'bug_devlog-1', { status: 'wont-fix' }, agent)).rejects.toThrow('why it stays');
    await updateBug(store, 'devlog', 'bug_devlog-1', { status: 'verified', note: 'The export test passes' }, agent);
    expect((await getBug(store, 'devlog', 'bug_devlog-1')).history[0]).toMatchObject({ bugId: 'bug_devlog-1', actor: 'claude-code', text: 'Moved from Open to Verified: The export test passes' });
  });

  it('counts a fixed bug as open until it is checked', async () => {
    expect([isOpenBug({ status: 'open' }), isOpenBug({ status: 'fixed' }), isOpenBug({ status: 'verified' }), isOpenBug({ status: 'wont-fix' })]).toEqual([true, true, false, false]);
  });

  it('does not overwrite a description that changed since it was read', async () => {
    const { revision } = await report('Login fails', { description: 'v1' });
    await updateBug(store, 'devlog', 'bug_devlog-1', { description: 'mine', revision }, uiActor);
    await expect(updateBug(store, 'devlog', 'bug_devlog-1', { description: 'theirs', revision }, agent)).rejects.toThrow('changed since');
    await expect(updateBug(store, 'devlog', 'bug_devlog-1', { description: 'theirs' }, agent)).rejects.toThrow('get_bug first');
  });

  it('logs the fix with its commits, and leaves what the developer wrote to them', async () => {
    await report('Login fails');
    const fix = createChangelogEntrySchema.parse({ text: 'Sessions survive a restart', commits: ['acme/web@a1b2c3d'] });
    expect((await createBugChangelogEntry(store, 'devlog', 'bug_devlog-1', fix, agent)).changelog).toMatchObject([{ id: 'bug_devlog-1_c1', by: 'claude-code', commits: ['acme/web@a1b2c3d'] }]);
    await updateBugChangelogEntry(store, 'devlog', 'bug_devlog-1', 'bug_devlog-1_c1', { text: 'Sessions are kept' }, uiActor);
    await expect(updateBugChangelogEntry(store, 'devlog', 'bug_devlog-1', 'bug_devlog-1_c1', { text: 'x' }, agent)).rejects.toThrow('The developer wrote bug_devlog-1_c1');
  });

  it('lists them by status, severity or words', async () => {
    await report('Login fails', { severity: 'critical' });
    await report('Footer is misaligned', { severity: 'low', status: 'wont-fix' });
    expect((await listBugs(store, 'devlog', { severity: 'critical' })).map((b) => b.id)).toEqual(['bug_devlog-1']);
    expect((await listBugs(store, 'devlog', { status: 'wont-fix' })).map((b) => b.id)).toEqual(['bug_devlog-2']);
    expect((await listBugs(store, 'devlog', { search: 'FOOTER' })).map((b) => b.id)).toEqual(['bug_devlog-2']);
  });

  it('tags a bug in lowercase, each tag once, and keeps in its history what was put on or taken off', async () => {
    await report('Badge shows 0', { tags: ['Safari', 'checkout', 'safari'] });
    expect((await getBug(store, 'devlog', 'bug_devlog-1')).tags).toEqual(['safari', 'checkout']);
    expect(() => createBugSchema.parse({ title: 'Comma', tags: ['safari, ios'] })).toThrow('without commas');

    await updateBug(store, 'devlog', 'bug_devlog-1', updateBugSchema.parse({ tags: ['checkout', 'regression', 'ios'] }), agent);
    await updateBug(store, 'devlog', 'bug_devlog-1', updateBugSchema.parse({ tags: ['ios', 'regression', 'checkout'] }), agent);
    const { tags, history } = await getBug(store, 'devlog', 'bug_devlog-1');
    expect(tags).toEqual(['ios', 'regression', 'checkout']);
    expect(history.map((e) => e.text)).toEqual(['Took off the tag safari', 'Tagged it regression, ios', 'Reported “Badge shows 0”, medium, in Open']);
  });

  it('lists the bugs with a tag', async () => {
    await report('Badge shows 0', { tags: ['safari'] });
    await report('Total is wrong', { tags: ['checkout'] });
    expect((await listBugs(store, 'devlog', listBugsSchema.parse({ tag: 'Safari' }))).map((b) => b.id)).toEqual(['bug_devlog-1']);
  });

  it('shows in what happened lately, apart from the tasks', async () => {
    await createTask(store, 'devlog', createTaskSchema.parse({ title: 'Build search' }), uiActor);
    await report('Search is slow', {}, agent);
    const activity = await getActivity(store, 'devlog');
    expect(activity).toContainEqual(expect.objectContaining({ bugId: 'bug_devlog-1', taskId: null, actor: 'claude-code', text: 'Reported “Search is slow”, medium, in Open' }));
    expect(activity).toContainEqual(expect.objectContaining({ taskId: 'DEV-001', bugId: null }));
  });
});
