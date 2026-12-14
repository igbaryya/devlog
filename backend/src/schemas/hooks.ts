import { z } from 'zod';

/** What Claude Code posts for the hooks in `mcp/claudeHooks.ts`; it sends more, none of it needed here. */
export const hookEventSchema = z.discriminatedUnion('hook_event_name', [
  z.object({
    hook_event_name: z.literal('PostToolUse'),
    session_id: z.string().min(1),
    tool_name: z.string(),
    tool_input: z.object({ file_path: z.string(), notebook_path: z.string(), project: z.string() }).partial(),
  }),
  z.object({ hook_event_name: z.literal('Stop'), session_id: z.string().min(1) }),
]);

export type HookEvent = z.infer<typeof hookEventSchema>;
export type ToolUseEvent = Extract<HookEvent, { hook_event_name: 'PostToolUse' }>;
