import { FastifyInstance } from 'fastify';
import { ACTIVE_WINDOW_MS, listSessions } from '../mcp/sessions';
import { MCP_SERVER_NAME } from '../mcp/server';

export async function settingsRoutes(fastify: FastifyInstance) {
  fastify.get('/settings', async () => {
    const sessions = listSessions();
    return {
      mcp: {
        name: MCP_SERVER_NAME,
        url: `http://127.0.0.1:${process.env.PORT || '4200'}/mcp`,
        activeWindowMinutes: ACTIVE_WINDOW_MS / 60_000,
        connected: sessions.filter((s) => s.active).length,
        sessions,
      },
      dataDir: fastify.store.root,
    };
  });
}
