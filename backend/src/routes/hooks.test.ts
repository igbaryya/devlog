import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FastifyInstance } from 'fastify';
import { claudeHooks, WRITE_JOURNAL_TOOL } from '../mcp/claudeHooks';
import { buildTestApp, LOCAL_WRITE } from '../test/helpers';

describe('Claude Code hooks', () => {
  let app: FastifyInstance;

  // Posted the way Claude Code would, from the settings DevLog hands out.
  const { PostToolUse, Stop } = claudeHooks('').hooks;
  const post = async (hook: { url: string; headers: Record<string, string> }, payload: object) => {
    const res = await app.inject({ method: 'POST', url: hook.url, headers: hook.headers, payload });
    expect(res.statusCode).toBe(200);
    return res.json();
  };
  const used = (tool_name: string, tool_input: object, session_id = 's1') =>
    post(PostToolUse[0].hooks[0], { hook_event_name: 'PostToolUse', session_id, cwd: '/code', tool_name, tool_input });
  const edit = (file_path: string, session_id?: string) => used('Edit', { file_path, old_string: 'a', new_string: 'b' }, session_id);
  const stop = (session_id = 's1') => post(Stop[0].hooks[0], { hook_event_name: 'Stop', session_id, stop_hook_active: false });

  beforeEach(async () => {
    app = await buildTestApp();
    for (const slug of ['shop', 'console'])
      await app.inject({ method: 'POST', url: '/api/projects', headers: LOCAL_WRITE, payload: { name: slug, slug, paths: [`/code/${slug}`] } });
  });

  afterEach(async () => {
    await stop('s1');
    await stop('s2');
    await app.close();
  });

  it('lets a turn end when it changed nothing, or nothing in a project', async () => {
    expect(await stop()).toEqual({});
    await edit('/elsewhere/notes.txt');
    expect(await stop()).toEqual({});
  });

  it('asks for the entry of every project the turn changed, once', async () => {
    await edit('/code/shop/price.js');
    await used('NotebookEdit', { notebook_path: '/code/console/report.ipynb' });
    const answer = await stop();
    expect(answer.decision).toBe('block');
    expect(answer.reason).toContain('shop, console');
    expect(await stop()).toEqual({});
  });

  it('stays quiet once the journal has it, and asks again after later changes', async () => {
    await edit('/code/shop/price.js');
    await used(WRITE_JOURNAL_TOOL, { project: 'shop', overview: 'Fixed the prices.' });
    expect(await stop()).toEqual({});
    await edit('/code/shop/price.js');
    expect((await stop()).decision).toBe('block');
  });

  it('only counts an entry for its own project and session', async () => {
    await edit('/code/shop/price.js');
    await used(WRITE_JOURNAL_TOOL, { project: 'console' });
    await used(WRITE_JOURNAL_TOOL, { project: 'shop' }, 's2');
    expect(await stop('s2')).toEqual({});
    expect((await stop()).reason).toContain('shop');
  });

  it('takes edits to large files', async () => {
    await used('Write', { file_path: '/code/shop/data.json', content: 'x'.repeat(3_000_000) });
    expect((await stop()).decision).toBe('block');
  });
});
