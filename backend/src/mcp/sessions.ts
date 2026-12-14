import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

/**
 * Live MCP sessions, in memory. Each agent that connects (Claude Code, Cursor, …) initializes one session and
 * identifies itself with `clientInfo`; the session id it gets back rides on every later request. A session counts
 * as connected while it has been active recently — clients don't always say goodbye (DELETE) when they quit —
 * and is closed after a longer idle period. A restart of DevLog drops every session; clients reconnect.
 */

export const ACTIVE_WINDOW_MS = 10 * 60 * 1000;
const IDLE_EXPIRY_MS = 60 * 60 * 1000;

export interface McpSessionView {
  id: string;
  client: { name: string; version: string } | null;
  userAgent: string | null;
  connectedAt: string;
  lastSeenAt: string;
  requests: number;
  toolCalls: number;
  active: boolean;
}

interface Entry {
  transport: StreamableHTTPServerTransport;
  server: McpServer;
  client: { name: string; version: string } | null;
  userAgent: string | null;
  connectedAt: number;
  lastSeenAt: number;
  requests: number;
  toolCalls: number;
}

const sessions = new Map<string, Entry>();

export function openSession(id: string, entry: Omit<Entry, 'connectedAt' | 'lastSeenAt' | 'requests' | 'toolCalls'>, now = Date.now()) {
  sessions.set(id, { ...entry, connectedAt: now, lastSeenAt: now, requests: 1, toolCalls: 0 });
}

export function getSession(id: string): Entry | undefined {
  return sessions.get(id);
}

export function touchSession(id: string, toolCall: boolean, now = Date.now()) {
  const s = sessions.get(id);
  if (!s) return;
  s.lastSeenAt = now;
  s.requests += 1;
  if (toolCall) s.toolCalls += 1;
}

export function closeSession(id: string | undefined) {
  if (id) sessions.delete(id);
}

/** Every known session, most recently active first, with stale ones closed on the way. */
export function listSessions(now = Date.now()): McpSessionView[] {
  sweepIdle(now);
  return [...sessions.entries()]
    .map(([id, s]) => ({
      id,
      client: s.client,
      userAgent: s.userAgent,
      connectedAt: new Date(s.connectedAt).toISOString(),
      lastSeenAt: new Date(s.lastSeenAt).toISOString(),
      requests: s.requests,
      toolCalls: s.toolCalls,
      active: now - s.lastSeenAt <= ACTIVE_WINDOW_MS,
    }))
    .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
}

export function sweepIdle(now = Date.now()) {
  for (const [id, s] of sessions) {
    if (now - s.lastSeenAt > IDLE_EXPIRY_MS) closeEntry(id, s);
  }
}

export async function closeAllSessions() {
  await Promise.all([...sessions.entries()].map(([id, s]) => closeEntry(id, s)));
}

async function closeEntry(id: string, s: Entry) {
  sessions.delete(id);
  await s.transport.close().catch(() => undefined);
  await s.server.close().catch(() => undefined);
}
