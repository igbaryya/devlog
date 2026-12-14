import { WRITE_JOURNAL_TOOL } from '../mcp/claudeHooks';
import type { HookEvent, ToolUseEvent } from '../schemas/hooks';
import type { Store } from '../storage/store';
import { listProjects, matchProject } from './projects';

/**
 * Which projects each Claude Code session has changed since it last journaled them. In memory: a restart of DevLog forgets
 * them, which costs one reminder.
 */
const unrecorded = new Map<string, Set<string>>();

/** Claude Code's hook output: `block` keeps the agent going with `reason` as its next instruction, and nothing lets it carry on. */
export type HookAnswer = { decision: 'block'; reason: string } | Record<string, never>;

export async function answerHook(store: Store, event: HookEvent): Promise<HookAnswer> {
  if (event.hook_event_name === 'Stop') return askForEntry(event.session_id);
  if (event.tool_name === WRITE_JOURNAL_TOOL) unrecorded.get(event.session_id)?.delete(event.tool_input.project ?? '');
  else await noteChange(store, event);
  return {};
}

async function noteChange(store: Store, { session_id, tool_input }: ToolUseEvent) {
  const file = tool_input.file_path ?? tool_input.notebook_path;
  const project = file && matchProject(await listProjects(store), file);
  if (!project) return;
  unrecorded.set(session_id, (unrecorded.get(session_id) ?? new Set()).add(project.slug));
}

/** Asks once per batch of changes: an agent that has a good reason not to journal them isn't asked again until it changes more. */
function askForEntry(sessionId: string): HookAnswer {
  const slugs = [...(unrecorded.get(sessionId) ?? [])];
  unrecorded.delete(sessionId);
  if (slugs.length === 0) return {};
  return {
    decision: 'block',
    reason:
      `You changed files in ${slugs.join(', ')}, and DevLog's journal doesn't have it yet. Before you finish, for each of these projects: ` +
      'read get_context, bring the day up to date with write_journal, and update or create the tasks this work calls for. ' +
      'Then give your final reply to the developer again, complete, without mentioning this reminder.',
  };
}
