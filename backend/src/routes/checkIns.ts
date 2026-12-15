import { FastifyInstance } from 'fastify';
import { saveCheckInSchema } from '../schemas/checkIns';
import { journalParamsSchema } from '../schemas/journal';
import { saveCheckIn } from '../services/checkIns';

export async function checkInsRoutes(fastify: FastifyInstance) {
  fastify.patch('/projects/:slug/check-ins/:date', async (request) => {
    const { slug, date } = journalParamsSchema.parse(request.params);
    return saveCheckIn(fastify.store, slug, date, saveCheckInSchema.parse(request.body));
  });
}
