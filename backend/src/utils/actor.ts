/** Who made a change: the developer in the web portal, or the agent whose MCP session sent it. */
export type Actor = { name: string; source: 'ui' | 'mcp' };

export const DEVELOPER = 'you';

export const uiActor: Actor = { name: DEVELOPER, source: 'ui' };

/** The name is whatever the client reported, and it is written into Markdown: keep it to one plain word-like token. */
export function agentActor(clientName: string | null): Actor {
  const name = (clientName ?? '').replace(/[^\w .-]+/g, ' ').trim().slice(0, 60);
  return { name: !name || name === DEVELOPER ? 'agent' : name, source: 'mcp' };
}
