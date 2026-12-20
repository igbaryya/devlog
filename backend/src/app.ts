import Fastify, { FastifyServerOptions } from 'fastify';
import { localGuard } from './plugins/localGuard';
import { bugsRoutes } from './routes/bugs';
import { checkInsRoutes } from './routes/checkIns';
import { eventsRoutes } from './routes/events';
import { hooksRoutes } from './routes/hooks';
import { journalRoutes } from './routes/journal';
import { mcpRoutes } from './routes/mcp';
import { milestonesRoutes } from './routes/milestones';
import { projectsRoutes } from './routes/projects';
import { searchRoutes } from './routes/search';
import { settingsRoutes } from './routes/settings';
import { tasksRoutes } from './routes/tasks';
import { storagePlugin } from './storage';
import { errorHandler } from './utils/errors';

/** Builds the app without listening, so tests can drive it with `app.inject`. */
export async function buildApp({ dataDir, ...opts }: FastifyServerOptions & { dataDir?: string } = {}) {
  const app = Fastify({ logger: true, ...opts });

  app.setErrorHandler(errorHandler);

  await app.register(localGuard);
  await app.register(storagePlugin, { dataDir });

  await app.register(projectsRoutes, { prefix: '/api' });
  await app.register(journalRoutes, { prefix: '/api' });
  await app.register(checkInsRoutes, { prefix: '/api' });
  await app.register(tasksRoutes, { prefix: '/api' });
  await app.register(bugsRoutes, { prefix: '/api' });
  await app.register(milestonesRoutes, { prefix: '/api' });
  await app.register(searchRoutes, { prefix: '/api' });
  await app.register(eventsRoutes, { prefix: '/api' });
  await app.register(settingsRoutes, { prefix: '/api' });
  await app.register(hooksRoutes, { prefix: '/api' });
  await app.register(mcpRoutes);

  app.get('/', async () => ({
    service: 'devlog-api',
    hint: 'API lives under /api — try GET /api/health. The Vite app (port 5193) proxies /api to this server.',
  }));

  app.get('/api/health', async () => ({ status: 'ok' }));

  return app;
}
