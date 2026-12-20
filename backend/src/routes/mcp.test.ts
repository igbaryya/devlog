import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FastifyInstance } from 'fastify';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { buildTestApp, LOCAL_WRITE } from '../test/helpers';
import { localDate } from '../utils/dates';

const DAY = {
  overview: 'I got the first version working.',
  whatHappened: 'The journal and the task board are both usable.',
  challenges: 'It went smoothly.',
  decisions: 'Plain files are enough.',
  nextSteps: 'Use it for a week.',
  quote: 'It works, and I still like it.',
};

describe('MCP endpoint', () => {
  let app: FastifyInstance;
  let client: Client;
  let address: string;

  const call = async (name: string, args: Record<string, unknown> = {}) => (await client.callTool({ name, arguments: args })) as any;
  const get = async (url: string) => (await app.inject({ method: 'GET', url: `/api${url}` })).json();

  beforeAll(async () => {
    app = await buildTestApp();
    address = await app.listen({ port: 0, host: '127.0.0.1' });
    await app.inject({ method: 'POST', url: '/api/projects', payload: { name: 'DevLog', slug: 'devlog', paths: ['/code/devlog'] }, headers: LOCAL_WRITE });

    client = new Client({ name: 'devlog-test', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${address}/mcp`)));
  });

  afterAll(async () => {
    await client.close();
    await app.close();
  });

  it('tells agents the routine, short enough not to be cut off', () => {
    const instructions = client.getInstructions()!;
    expect(instructions).toContain('write_journal');
    expect(instructions.length).toBeLessThan(2000);
  });

  it('matches the folder an agent works in to its project', async () => {
    expect((await call('list_projects', { cwd: '/code/devlog/backend' })).structuredContent.match).toBe('devlog');
    expect((await call('list_projects', { cwd: '/code/devlog-other' })).structuredContent.match).toBeNull();
  });

  it('creates the day, then updates the same entry', async () => {
    expect((await call('get_context', { project: 'devlog' })).structuredContent).toMatchObject({ today: localDate(), journal: null, openTasks: [] });
    const created = await call('write_journal', { project: 'devlog', ...DAY });
    expect(created.structuredContent.created).toBe(true);

    const again = await call('write_journal', { project: 'devlog', ...DAY });
    expect(again.isError).toBe(true);
    expect(again.content[0].text).toContain('already has an entry');

    const { revision } = created.structuredContent.entry;
    const updated = await call('write_journal', { project: 'devlog', nextSteps: 'Show it to a friend.', revision });
    expect(updated.structuredContent.created).toBe(false);

    const entries = await get('/projects/devlog/journal');
    expect(entries).toMatchObject([{ date: localDate(), updatedBy: 'devlog-test', quote: DAY.quote }]);
  });

  it('tells agents what the developer planned for today', async () => {
    await app.inject({ method: 'PATCH', url: `/api/projects/devlog/check-ins/${localDate()}`, payload: { plan: 'Ship the overview.' }, headers: LOCAL_WRITE });
    expect((await call('get_context', { project: 'devlog' })).structuredContent.checkIn).toMatchObject({ plan: 'Ship the overview.', satisfaction: null });
  });

  it('refuses code in the journal', async () => {
    const res = await call('write_journal', { project: 'devlog', ...DAY, overview: 'Ran:\n```\nnpm test\n```' });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain('no code blocks');
  });

  it.each([
    ['“It works.”', 'leave out the quotation marks'],
    ['It works.\nAnd I like it.', 'one line only'],
    ['It works. '.repeat(20), '140'],
  ])('refuses the quote %j', async (quote, reason) => {
    const res = await call('write_journal', { project: 'devlog', ...DAY, quote });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain(reason);
  });

  it('tells agents which days the developer flagged as too long, and takes their summary', async () => {
    const date = localDate();
    const flag = (summarize: boolean) =>
      fetch(`${address}/api/projects/devlog/journal/${date}`, { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-devlog': '1' }, body: JSON.stringify({ summarize }) });
    expect((await flag(true)).status).toBe(200);

    const context = (await call('get_context', { project: 'devlog' })).structuredContent;
    expect(context.summariesWanted).toEqual([date]);
    expect((await call('write_journal', { project: 'devlog', summary: '## Summary\n\nShort.', revision: context.journal.revision })).content[0].text).toContain('leave out the heading');

    await call('write_journal', { project: 'devlog', summary: 'It works.', revision: context.journal.revision });
    expect(await get(`/projects/devlog/journal/${date}`)).toMatchObject({ summary: 'It works.', summaryWanted: false, content: context.journal.content });
    expect((await call('get_context', { project: 'devlog' })).structuredContent.summariesWanted).toEqual([]);
    expect((await flag(false)).status).toBe(200);
  });

  it('shares tasks with the portal, and records who changed them', async () => {
    const created = await call('create_task', { project: 'devlog', title: 'Add keyboard shortcuts', subtasks: ['List them'] });
    const { id } = created.structuredContent.task;
    expect(id).toBe('DEV-001');

    await call('update_task', { project: 'devlog', id, status: 'in-progress' });
    await call('update_subtask', { project: 'devlog', taskId: id, id: `${id}_s1`, done: true });
    const viaRest = await get(`/projects/devlog/tasks/${id}`);
    expect(viaRest).toMatchObject({ status: 'in-progress', subtasks: [{ done: true }] });
    expect(viaRest.history.map((e: any) => e.actor)).toEqual(['devlog-test', 'devlog-test', 'devlog-test']);
  });

  it('lets an agent put a task in a group, and shows it the groups there are', async () => {
    const { task } = (await call('create_task', { project: 'devlog', title: 'Show the shortcuts', group: 'Keyboard' })).structuredContent;
    await call('update_task', { project: 'devlog', id: 'DEV-001', group: 'keyboard' });
    expect((await call('get_context', { project: 'devlog' })).structuredContent.openTasks).toMatchObject([{ id: 'DEV-001', group: 'Keyboard' }, { id: task.id, group: 'Keyboard' }]);
    await call('delete_task', { project: 'devlog', id: task.id });
  });

  it('logs what changed for a task, with its commits, and finds the task by one of them', async () => {
    const entry = { text: 'Every action has a key', commits: ['acme/web@a1b2c3d'] };
    const { task } = (await call('create_changelog_entry', { project: 'devlog', taskId: 'DEV-001', ...entry })).structuredContent;
    expect(task.changelog).toMatchObject([{ id: 'DEV-001_c1', by: 'devlog-test', ...entry }]);
    expect((await call('update_changelog_entry', { project: 'devlog', taskId: 'DEV-001', id: 'DEV-001_c1', commits: [...entry.commits, 'api@0f9e8d7'] })).isError).toBeUndefined();

    const found = (await call('search', { project: 'devlog', q: '0f9e8d7' })).structuredContent;
    expect(found).toMatchObject({ results: [{ id: 'DEV-001', passages: [{ section: 'Changelog' }] }], corrected: [] });
    expect((await call('get_context', { project: 'devlog' })).structuredContent.openTasks[0]).not.toHaveProperty('changelog');
    expect((await call('list_tasks', { project: 'devlog' })).structuredContent.tasks[0]).not.toHaveProperty('changelog');

    const refused = await call('create_changelog_entry', { project: 'devlog', taskId: 'DEV-001', text: 'x', commits: ['the last one'] });
    expect(refused.isError).toBe(true);
    expect(refused.content[0].text).toContain('expected a commit such as a1b2c3d');
  });

  it('lets an agent report a bug, log its fix on it, and find it again', async () => {
    const { bug } = (await call('report_bug', { project: 'devlog', title: 'The export is empty', severity: 'high', description: 'Export a project: the file has no rows.' })).structuredContent;
    expect(bug.id).toBe('bug_devlog-1');
    expect((await call('get_context', { project: 'devlog' })).structuredContent.openBugs).toMatchObject([{ id: bug.id, severity: 'high', status: 'open' }]);

    const both = await call('create_changelog_entry', { project: 'devlog', taskId: 'DEV-001', bugId: bug.id, text: 'Rows are written again' });
    expect(both.content[0].text).toContain('Send taskId or bugId');
    const { bug: logged } = (await call('create_changelog_entry', { project: 'devlog', bugId: bug.id, text: 'Rows are written again', commits: ['acme/web@a1b2c3d'] })).structuredContent;
    expect(logged.changelog).toMatchObject([{ id: 'bug_devlog-1_c1', by: 'devlog-test' }]);
    await call('update_changelog_entry', { project: 'devlog', bugId: bug.id, id: 'bug_devlog-1_c1', commits: ['acme/web@a1b2c3d', 'acme/web@b2c3d4e'] });
    expect((await call('update_changelog_entry', { project: 'devlog', bugId: bug.id, id: 'DEV-001_c1', text: 'x' })).content[0].text).toContain('bug_devlog-1_c1');
    expect((await call('update_bug', { project: 'devlog', id: bug.id, status: 'verified' })).content[0].text).toContain('what confirmed');
    await call('update_bug', { project: 'devlog', id: bug.id, status: 'fixed' });

    expect((await call('search', { project: 'devlog', q: 'BUG_devlog-1' })).structuredContent.results[0]).toMatchObject({ kind: 'bug', id: bug.id, bug: { status: 'fixed' } });
    expect((await call('search', { project: 'devlog', q: 'export rows', kind: 'bug' })).structuredContent.results).toMatchObject([{ id: bug.id }]);
    expect(await get(`/projects/devlog/bugs/${bug.id}`)).toMatchObject({ changelog: [{ commits: ['acme/web@a1b2c3d', 'acme/web@b2c3d4e'] }], history: { length: 4 } });
    await call('delete_bug', { project: 'devlog', id: bug.id });
  });

  it('keeps bugs for the portal over REST', async () => {
    const send = (method: 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) => app.inject({ method, url: `/api/projects/devlog${url}`, payload, headers: LOCAL_WRITE });
    const created = await send('POST', '/bugs', { title: 'The footer covers the last row', severity: 'low' });
    expect(created.statusCode).toBe(201);
    const { id } = created.json();
    expect((await send('PATCH', `/bugs/${id}`, { status: 'wont-fix' })).json()).toMatchObject({ status: 'wont-fix', resolved: expect.any(String) });
    expect((await send('POST', `/bugs/${id}/changelog`, { text: 'Left as it is' })).statusCode).toBe(201);
    expect((await send('PATCH', `/bugs/${id}`, { severity: 'severe' })).statusCode).toBe(400);
    expect((await get('/projects/devlog/bugs?status=wont-fix')).map((b: { id: string }) => b.id)).toEqual([id]);
    expect((await send('DELETE', `/bugs/${id}`)).json()).toEqual({ deleted: id });
    expect((await app.inject({ method: 'GET', url: `/api/projects/devlog/bugs/${id}` })).statusCode).toBe(404);
  });

  it('lets an agent ask, the developer answer in the portal, and the next agent read the answer', async () => {
    const send = (method: 'PATCH' | 'DELETE', url: string, payload?: object) => app.inject({ method, url: `/api/projects/devlog${url}`, payload, headers: LOCAL_WRITE });
    const asked = { question: 'Which format?', options: ['CSV', 'Markdown'], recommended: 2 };
    const { task } = (await call('create_task', { project: 'devlog', title: 'Let people export a project', questions: [asked] })).structuredContent;
    const q1 = `${task.id}_q1`;
    expect(task.questions).toMatchObject([{ id: q1, by: 'devlog-test', recommended: 2, answer: null }]);

    expect((await send('PATCH', `/tasks/${task.id}/questions/${q1}`, { answer: { choice: 2, text: 'People read it' } })).json().questions[0].answer).toMatchObject({ choice: 2, by: 'you' });
    expect((await call('update_question', { project: 'devlog', taskId: task.id, id: q1, answer: { choice: 1 } })).content[0].text).toContain('The developer answered');
    const open = (await call('get_context', { project: 'devlog' })).structuredContent.openTasks.find((t: { id: string }) => t.id === task.id);
    expect(open.questions).toMatchObject([{ text: 'Which format?', answer: { choice: 2, text: 'People read it' } }]);
    expect((await call('search', { project: 'devlog', q: 'markdown', kind: 'task' })).structuredContent.results).toMatchObject([{ id: task.id, passages: [{ section: 'Questions' }] }]);

    const { bug } = (await call('report_bug', { project: 'devlog', title: 'The export drops emoji' })).structuredContent;
    expect((await call('ask_question', { project: 'devlog', question: 'Drop them on purpose?' })).content[0].text).toContain('Send taskId or bugId');
    expect((await call('ask_question', { project: 'devlog', bugId: bug.id, question: 'Drop them on purpose?' })).structuredContent.bug.questions).toMatchObject([{ id: `${bug.id}_q1` }]);
    const passed = await call('update_question', { project: 'devlog', bugId: bug.id, id: `${bug.id}_q1`, answer: { text: 'No, keep them' } });
    expect(passed.structuredContent.bug.questions[0].answer).toMatchObject({ choice: null, by: 'devlog-test' });
    expect((await call('delete_question', { project: 'devlog', bugId: bug.id, id: `${bug.id}_q1` })).content[0].text).toContain('is answered');
    expect((await send('DELETE', `/bugs/${bug.id}/questions/${bug.id}_q1`)).json().questions).toEqual([]);
    await call('delete_bug', { project: 'devlog', id: bug.id });
    await call('delete_task', { project: 'devlog', id: task.id });
  });

  it('lets an agent plan a milestone in releases, ship work in one, take it live with its notes, and attach the day', async () => {
    const { milestone } = (await call('create_milestone', { project: 'devlog', title: 'Self-serve checkout', goal: 'A shop owner goes live without us.' })).structuredContent;
    expect(milestone).toMatchObject({ id: 'ms_devlog-1', releases: [] });
    const { release } = (await call('create_release', { project: 'devlog', milestone: milestone.id, title: 'Payments', start: '2026-12-15', end: '2026-12-31' })).structuredContent;
    expect(release).toMatchObject({ id: 'rel_devlog-1', status: 'planned', version: null });

    const { task } = (await call('create_task', { project: 'devlog', title: 'Take card payments', release: release.id })).structuredContent;
    expect(task.release).toBe(release.id);
    expect((await call('update_task', { project: 'devlog', id: task.id, release: 'rel_devlog-9' })).content[0].text).toBe('Release rel_devlog-9 not found');
    expect((await call('get_context', { project: 'devlog' })).structuredContent.milestones).toMatchObject([{ id: milestone.id, goal: 'A shop owner goes live without us.', releases: [{ id: release.id }] }]);

    expect((await call('update_release', { project: 'devlog', id: release.id, status: 'live' })).content[0].text).toContain('what confirmed it is in production');
    const { revision } = (await call('get_milestone', { project: 'devlog', id: milestone.id })).structuredContent.milestone.releases[0];
    const live = await call('update_release', { project: 'devlog', id: release.id, status: 'live', version: 'v2.4.0', note: 'The deploy finished', notes: '- Pay by card at checkout', revision });
    expect(live.structuredContent.release).toMatchObject({ status: 'live', version: 'v2.4.0', live: expect.any(String) });

    await call('update_milestone', { project: 'devlog', id: milestone.id, journal: [localDate()] });
    const read = (await call('get_milestone', { project: 'devlog', id: milestone.id })).structuredContent.milestone;
    expect(read).toMatchObject({ journal: [localDate()], releases: [{ notes: '- Pay by card at checkout', tasks: [{ id: task.id, title: 'Take card payments' }], bugs: [] }] });
    expect(read.history[0]).toMatchObject({ id: milestone.id, actor: 'devlog-test', text: `Attached the journal of ${localDate()}` });
    expect((await call('get_context', { project: 'devlog' })).structuredContent.milestones).toEqual([]);
    expect((await call('list_milestones', { project: 'devlog' })).structuredContent.milestones[0].releases[0]).not.toHaveProperty('notes');

    expect((await call('delete_release', { project: 'devlog', id: release.id })).structuredContent).toEqual({ deleted: release.id });
    expect((await get(`/projects/devlog/tasks/${task.id}`)).release).toBeNull();
    await call('delete_milestone', { project: 'devlog', id: milestone.id });
    await call('delete_task', { project: 'devlog', id: task.id });
  });

  it('keeps milestones and releases for the portal over REST', async () => {
    const send = (method: 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) => app.inject({ method, url: `/api/projects/devlog${url}`, payload, headers: LOCAL_WRITE });
    const created = await send('POST', '/milestones', { title: 'Teams' });
    expect(created.statusCode).toBe(201);
    const { id } = created.json();
    const release = await send('POST', '/releases', { milestone: id, title: 'Invites', version: 'v3.0.0' });
    expect(release.statusCode).toBe(201);
    expect((await send('PATCH', `/releases/${release.json().id}`, { status: 'live' })).json()).toMatchObject({ status: 'live', live: expect.any(String) });
    expect((await send('PATCH', `/releases/${release.json().id}`, { status: 'shipped' })).statusCode).toBe(400);
    expect((await send('PATCH', `/milestones/${id}`, { goal: 'Teams share a shop.' })).json()).toMatchObject({ goal: 'Teams share a shop.', releases: [{ title: 'Invites' }] });
    expect(await get(`/projects/devlog/releases/${release.json().id}`)).toMatchObject({ history: { length: 2 } });
    expect((await get('/projects/devlog/milestones')).map((m: { id: string }) => m.id)).toEqual([id]);
    expect((await send('DELETE', `/milestones/${id}`)).json()).toEqual({ deleted: id, releases: [release.json().id] });
    expect((await app.inject({ method: 'GET', url: `/api/projects/devlog/milestones/${id}` })).statusCode).toBe(404);
  });

  it('finds passages by other words, and reads a name the agent replaced under both', async () => {
    const { revision } = (await call('get_journal', { project: 'devlog' })).structuredContent.entry;
    const written = await call('write_journal', {
      project: 'devlog',
      whatHappened: '- **Moving the build server.** It runs on the old laptop now.',
      names: [{ name: 'Jenkins', writtenAs: 'the build server' }, { name: 'Hive', writtenAs: 'deployment tool' }],
      revision,
    });
    expect(written.structuredContent.namesRefused).toEqual(["Hive = deployment tool: the entry doesn't say that"]);

    const found = (await call('search', { project: 'devlog', q: 'jenkins' })).structuredContent;
    expect(found).toMatchObject({
      results: [{ kind: 'journal', id: localDate(), passages: [{ section: 'What Happened', text: 'Moving the build server. It runs on the old laptop now.' }], missing: [] }],
      related: [{ typed: 'jenkins', found: ['build server'] }],
    });
    expect((await call('search', { project: 'devlog', q: 'shortcut', kind: 'task' })).structuredContent.results).toMatchObject([{ id: 'DEV-001' }]);
  });

  it('answers a missing project or task with a clear error', async () => {
    expect((await call('get_context', { project: 'nope' })).content[0].text).toBe('Project "nope" not found');
    expect((await call('get_task', { project: 'devlog', id: 'DEV-999' })).content[0].text).toBe('Task DEV-999 not found');
  });

  it('tells open pages when a project changed', async () => {
    const controller = new AbortController();
    const res = await fetch(`${address}/api/events`, { signal: controller.signal });
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();

    await call('create_task', { project: 'devlog', title: 'Something new' });
    let received = '';
    while (!received.includes('event: project')) received += (await reader.read()).value;
    expect(received).toContain('data: {"slug":"devlog"}');
    controller.abort();
  });
});
