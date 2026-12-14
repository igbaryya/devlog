import { FastifyInstance } from 'fastify';
import { journalParamsSchema, saveJournalSchema } from '../schemas/journal';
import { projectParamsSchema } from '../schemas/projects';
import { getEntry, listEntries, saveEntry } from '../services/journal';
import { uiActor } from '../utils/actor';

export async function journalRoutes(fastify: FastifyInstance) {
  fastify.get('/projects/:slug/journal', async (request) => listEntries(fastify.store, projectParamsSchema.parse(request.params).slug));

  fastify.get('/projects/:slug/journal/:date', async (request) => {
    const { slug, date } = journalParamsSchema.parse(request.params);
    return getEntry(fastify.store, slug, date);
  });

  fastify.put('/projects/:slug/journal/:date', async (request) => {
    const { slug, date } = journalParamsSchema.parse(request.params);
    return saveEntry(fastify.store, slug, date, saveJournalSchema.parse(request.body), uiActor);
  });
}
