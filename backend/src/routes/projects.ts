import { FastifyInstance } from 'fastify';
import { journalParamsSchema } from '../schemas/journal';
import { createProjectSchema, projectParamsSchema, saveWordsSchema, updateProjectSchema } from '../schemas/projects';
import { getActivity } from '../services/activity';
import { getNeedsYou } from '../services/needsYou';
import { getDay, getOverview, writtenDays } from '../services/overview';
import { createProject, deleteProject, getProject, listProjects, updateProject } from '../services/projects';
import { saveWords } from '../services/words';

export async function projectsRoutes(fastify: FastifyInstance) {
  fastify.get('/projects', async () => listProjects(fastify.store));

  fastify.post('/projects', async (request, reply) => {
    const project = await createProject(fastify.store, createProjectSchema.parse(request.body));
    return reply.code(201).send(project);
  });

  fastify.get('/projects/:slug', async (request) => getProject(fastify.store, projectParamsSchema.parse(request.params).slug));

  fastify.patch('/projects/:slug', async (request) => {
    const { slug } = projectParamsSchema.parse(request.params);
    return updateProject(fastify.store, slug, updateProjectSchema.parse(request.body));
  });

  fastify.put('/projects/:slug/words', async (request) => {
    const { slug } = projectParamsSchema.parse(request.params);
    return saveWords(fastify.store, slug, saveWordsSchema.parse(request.body));
  });

  fastify.delete('/projects/:slug', async (request) => deleteProject(fastify.store, projectParamsSchema.parse(request.params).slug));

  fastify.get('/projects/:slug/overview', async (request) => getOverview(fastify.store, projectParamsSchema.parse(request.params).slug));

  fastify.get('/projects/:slug/days', async (request) => writtenDays(fastify.store, projectParamsSchema.parse(request.params).slug));

  fastify.get('/projects/:slug/days/:date', async (request) => {
    const { slug, date } = journalParamsSchema.parse(request.params);
    return getDay(fastify.store, slug, date);
  });

  fastify.get('/projects/:slug/activity', async (request) => getActivity(fastify.store, projectParamsSchema.parse(request.params).slug));

  fastify.get('/projects/:slug/needs-you', async (request) => getNeedsYou(fastify.store, projectParamsSchema.parse(request.params).slug));
}
