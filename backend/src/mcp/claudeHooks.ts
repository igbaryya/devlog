import { LOCAL_HEADER } from '../plugins/localGuard';
import { MCP_SERVER_NAME } from './server';

/**
 * Optional hooks for Claude Code's settings.json. The MCP instructions ask an agent to journal, and it sometimes forgets. With these,
 * DevLog hears about every changed file and every journal write, and stops a turn from ending while one is missing.
 * Claude Code ignores a hook it can't reach, so agents work as usual when DevLog isn't running.
 */

export const HOOKS_PATH = '/api/hooks/claude-code';

export const WRITE_JOURNAL_TOOL = `mcp__${MCP_SERVER_NAME}__write_journal`;

export function claudeHooks(baseUrl: string) {
  const hooks = [{ type: 'http', url: `${baseUrl}${HOOKS_PATH}`, headers: { [LOCAL_HEADER]: '1' }, timeout: 5 }];
  return {
    hooks: {
      PostToolUse: [{ matcher: `Edit|Write|NotebookEdit|${WRITE_JOURNAL_TOOL}`, hooks }],
      Stop: [{ hooks }],
    },
  };
}
