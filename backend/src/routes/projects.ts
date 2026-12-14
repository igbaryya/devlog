import { FastifyInstance } from 'fastify';
import { createProjectSchema, projectParamsSchema, updateProjectSchema } from '../schemas/projects';
import { getOverview } from '../services/overview';
import { createProject, deleteProject, getProject, listProjects, updateProject } from '../services/projects';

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

  fastify.delete('/projects/:slug', async (request) => deleteProject(fastify.store, projectParamsSchema.parse(request.params).slug));

  fastify.get('/projects/:slug/overview', async (request) => getOverview(fastify.store, projectParamsSchema.parse(request.params).slug));
}
