import fs from 'fs';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildTestApp, LOCAL_WRITE, tempDataDir } from '../test/helpers';
import { daysAgo, localDate } from '../utils/dates';

describe('projects', () => {
  let app: FastifyInstance;
  let dataDir: string;

  const send = (method: 'POST' | 'PATCH' | 'DELETE' | 'PUT', url: string, payload?: object) => app.inject({ method, url: `/api${url}`, payload, headers: LOCAL_WRITE });
  const get = async (url: string) => (await app.inject({ method: 'GET', url: `/api${url}` })).json();

  beforeEach(async () => {
    dataDir = tempDataDir();
    app = await buildTestApp(dataDir);
  });

  afterEach(async () => {
    await app.close();
  });

  it('keeps each project in its own folder and reads it back after a restart', async () => {
    expect((await send('POST', '/projects', { name: 'DevLog', slug: 'devlog', description: 'A journal.', paths: ['/code/devlog'] })).statusCode).toBe(201);
    await app.close();
    app = await buildTestApp(dataDir);
    expect(await get('/projects')).toMatchObject([{ slug: 'devlog', name: 'DevLog', description: 'A journal.', paths: ['/code/devlog'], taskPrefix: 'DEV' }]);
    expect(fs.readFileSync(path.join(dataDir, 'projects/devlog/project.md'), 'utf8')).toContain('# DevLog\n\nA journal.');
  });

  it('renames without changing the slug', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    const renamed = (await send('PATCH', '/projects/devlog', { name: 'My Log', slug: 'other' })).json();
    expect(renamed).toMatchObject({ name: 'My Log', slug: 'devlog' });
  });

  it('refuses a slug that is taken, or that would leave the projects folder', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    expect((await send('POST', '/projects', { name: 'Again', slug: 'devlog' })).statusCode).toBe(409);
    expect((await send('POST', '/projects', { name: 'Out', slug: '../out' })).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: '/api/projects/..%2F..' })).statusCode).toBe(400);
  });

  it('moves a deleted project to the trash folder', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    const { movedTo } = (await send('DELETE', '/projects/devlog')).json();
    expect(fs.existsSync(path.join(movedTo, 'project.md'))).toBe(true);
    expect(await get('/projects')).toEqual([]);
  });

  it('sums up the project for the overview', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    await send('POST', '/projects/devlog/tasks', { title: 'Build the board', status: 'in-progress' });
    await send('POST', '/projects/devlog/tasks', { title: 'Pick a name', status: 'done' });
    await send('PUT', '/projects/devlog/journal/2026-12-14', { content: '## Overview\n\nA good start.' });

    const overview = await get('/projects/devlog/overview');
    expect(overview).toMatchObject({
      latestEntry: { date: '2026-12-14', content: '## Overview\n\nA good start.' },
      active: [{ id: 'DEV-001' }],
      recentlyDone: [{ id: 'DEV-002' }],
      counts: { 'in-progress': 1, done: 1, todo: 0 },
    });
  });

  it('lists what needs the developer: the questions that wait, then the tasks in review and the fixes to check', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    await send('POST', '/projects/devlog/tasks', { title: 'Build the board', questions: [{ question: 'Columns or rows?', options: ['Columns', 'Rows'], recommended: 1 }, { question: 'Who uses it?' }] });
    await send('POST', '/projects/devlog/tasks', { title: 'Pick a name', status: 'in-review' });
    await send('POST', '/projects/devlog/bugs', { title: 'The board flickers', status: 'fixed', questions: [{ question: 'Only in Safari?' }] });
    await send('PATCH', '/projects/devlog/tasks/DEV-001/questions/DEV-001_q2', { answer: { text: 'Me' } });

    expect((await get('/projects/devlog/overview')).needsYou).toEqual([
      { kind: 'question', on: 'task', id: 'DEV-001', title: 'Build the board', question: { id: 'DEV-001_q1', text: 'Columns or rows?' } },
      { kind: 'question', on: 'bug', id: 'bug_devlog-1', title: 'The board flickers', question: { id: 'bug_devlog-1_q1', text: 'Only in Safari?' } },
      { kind: 'review', on: 'task', id: 'DEV-002', title: 'Pick a name', question: null },
      { kind: 'fix', on: 'bug', id: 'bug_devlog-1', title: 'The board flickers', question: null },
    ]);
  });

  it('shows the day\'s plan and how it went on the overview', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    await send('POST', '/projects/devlog/tasks', { title: 'Pick a name', status: 'done' });
    expect(await get('/projects/devlog/overview')).toMatchObject({ checkIn: null, doneToday: [{ id: 'DEV-001' }] });

    await send('PATCH', `/projects/devlog/check-ins/${localDate()}`, { plan: 'Ship it.' });
    const saved = await send('PATCH', `/projects/devlog/check-ins/${localDate()}`, { reflection: 'Shipped.', satisfaction: 5 });
    expect(saved.json()).toMatchObject({ date: localDate(), plan: 'Ship it.', reflection: 'Shipped.', satisfaction: 5 });

    const { checkIn, lastDays } = await get('/projects/devlog/overview');
    expect(checkIn).toMatchObject({ plan: 'Ship it.', satisfaction: 5 });
    expect(lastDays).toHaveLength(14);
    expect(lastDays.at(-1)).toEqual({ date: localDate(), satisfaction: 5 });
    expect(fs.existsSync(path.join(dataDir, `projects/devlog/check-ins/${localDate()}.md`))).toBe(true);
    expect((await send('PATCH', '/projects/devlog/check-ins/2026-13-01', { plan: 'x' })).statusCode).toBe(400);
  });

  it('shows an earlier day: the plan, how it went, what got done and the entry', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    await send('PATCH', '/projects/devlog/check-ins/2026-12-14', { plan: 'Ship it.', reflection: 'Shipped.', satisfaction: 4 });
    await send('PUT', '/projects/devlog/journal/2026-12-15', { content: '## Overview\n\nA good start.' });
    await send('POST', '/projects/devlog/tasks', { title: 'Pick a name', status: 'done' });

    expect(await get('/projects/devlog/days')).toEqual(['2026-12-15', '2026-12-14']);
    expect(await get('/projects/devlog/days/2026-12-14')).toMatchObject({
      date: '2026-12-14',
      checkIn: { plan: 'Ship it.', reflection: 'Shipped.', satisfaction: 4 },
      entry: null,
      done: [],
    });
    expect(await get('/projects/devlog/days/2026-12-15')).toMatchObject({ checkIn: null, entry: { content: '## Overview\n\nA good start.' } });
    expect(await get(`/projects/devlog/days/${localDate()}`)).toMatchObject({ done: [{ id: 'DEV-001' }] });
    expect(await get(`/projects/devlog/days/${localDate(daysAgo(1))}`)).toMatchObject({ done: [] });
    expect((await app.inject({ method: 'GET', url: '/api/projects/devlog/days/2026-13-01' })).statusCode).toBe(400);
  });

  it('lists what happened lately, newest first', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    expect(await get('/projects/devlog/activity')).toEqual([]);

    await send('POST', '/projects/devlog/tasks', { title: 'Build the board' });
    await send('PUT', '/projects/devlog/journal/2026-12-14', { content: '## Overview\n\nA good start.' });
    const [first, second] = await get('/projects/devlog/activity');
    expect(first).toMatchObject({ text: 'Wrote in the journal', date: '2026-12-14', taskId: null, actor: 'you' });
    expect(second).toMatchObject({ taskId: 'DEV-001', date: null, actor: 'you' });
  });

  it('searches the journal and tasks, also by the project\'s own names', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    await send('PUT', '/projects/devlog/journal/2026-12-14', { content: '## Overview\n\nThe **build server** moved.' });
    await send('POST', '/projects/devlog/tasks', { title: 'Back up the build server' });
    const saved = await send('PUT', '/projects/devlog/words', { words: [['Jenkins', 'build server']] });
    expect(saved.json().words).toEqual([['Jenkins', 'build server']]);

    const found = await get('/projects/devlog/search?q=jenkins');
    expect(found.counts).toEqual({ journal: 1, task: 1, bug: 0 });
    expect((await get('/projects/devlog/search?q=jenkins&kind=journal')).results).toMatchObject([
      { id: '2026-12-14', passages: [{ section: 'Overview', pieces: [{ text: 'The ', hit: false }, { text: 'build server', hit: true }, { text: ' moved.', hit: false }] }] },
    ]);
  });

  it('refuses an empty search, one in a project that does not exist, and a name without a letter', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    const status = async (url: string) => (await app.inject({ method: 'GET', url: `/api${url}` })).statusCode;
    expect(await status('/projects/devlog/search?q=%20')).toBe(400);
    expect(await status('/projects/nope/search?q=board')).toBe(404);
    expect((await send('PUT', '/projects/devlog/words', { words: [['Jenkins', '...']] })).statusCode).toBe(400);
  });

  it('adds, changes and deletes an entry in a task\'s changelog', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    await send('POST', '/projects/devlog/tasks', { title: 'Build the board' });
    const url = '/projects/devlog/tasks/DEV-001/changelog';
    const added = await send('POST', url, { text: 'Cards can be dragged', commits: ['https://github.com/acme/web/commit/a1b2c3d'] });
    expect(added.statusCode).toBe(201);
    expect(added.json().changelog).toMatchObject([{ id: 'DEV-001_c1', by: 'you', commits: ['acme/web@a1b2c3d'] }]);

    expect((await send('PATCH', `${url}/DEV-001_c1`, { commits: [] })).json().changelog).toMatchObject([{ text: 'Cards can be dragged', commits: [] }]);
    expect((await send('POST', url, { text: 'x', commits: ['nope'] })).statusCode).toBe(400);
    expect((await send('DELETE', `${url}/DEV-001_c1`)).json().changelog).toEqual([]);
    expect((await send('DELETE', `${url}/DEV-001_c1`)).statusCode).toBe(404);
  });

  it('says which file to fix when its frontmatter is broken', async () => {
    await send('POST', '/projects', { name: 'DevLog', slug: 'devlog' });
    fs.writeFileSync(path.join(dataDir, 'projects/devlog/project.md'), '---\nname: "unclosed\n---\n');
    const res = await app.inject({ method: 'GET', url: '/api/projects/devlog' });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toContain('projects/devlog/project.md');
  });
});
