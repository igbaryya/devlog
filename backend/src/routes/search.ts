import { FastifyInstance } from 'fastify';
import { projectParamsSchema } from '../schemas/projects';
import { searchSchema } from '../schemas/search';
import { search } from '../services/search';

export async function searchRoutes(fastify: FastifyInstance) {
  fastify.get('/projects/:slug/search', async (request) => {
    const { slug } = projectParamsSchema.parse(request.params);
    return search(fastify.store, slug, searchSchema.parse(request.query));
  });
}
