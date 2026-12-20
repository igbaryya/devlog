import { FastifyInstance } from 'fastify';
import { createMilestoneSchema, createReleaseSchema, milestoneParamsSchema, releaseParamsSchema, updateMilestoneSchema, updateReleaseSchema } from '../schemas/milestones';
import { projectParamsSchema } from '../schemas/projects';
import { createMilestone, createRelease, getMilestone, getRelease, listMilestones, updateMilestone, updateRelease } from '../services/milestones';
import { deleteMilestone, deleteRelease } from '../services/releaseWork';
import { uiActor } from '../utils/actor';

export async function milestonesRoutes(fastify: FastifyInstance) {
  fastify.get('/projects/:slug/milestones', async (request) => {
    const { slug } = projectParamsSchema.parse(request.params);
    return listMilestones(fastify.store, slug);
  });

  fastify.post('/projects/:slug/milestones', async (request, reply) => {
    const { slug } = projectParamsSchema.parse(request.params);
    const milestone = await createMilestone(fastify.store, slug, createMilestoneSchema.parse(request.body), uiActor);
    return reply.code(201).send(milestone);
  });

  fastify.get('/projects/:slug/milestones/:id', async (request) => {
    const { slug, id } = milestoneParamsSchema.parse(request.params);
    return getMilestone(fastify.store, slug, id);
  });

  fastify.patch('/projects/:slug/milestones/:id', async (request) => {
    const { slug, id } = milestoneParamsSchema.parse(request.params);
    return updateMilestone(fastify.store, slug, id, updateMilestoneSchema.parse(request.body), uiActor);
  });

  fastify.delete('/projects/:slug/milestones/:id', async (request) => {
    const { slug, id } = milestoneParamsSchema.parse(request.params);
    return deleteMilestone(fastify.store, slug, id, uiActor);
  });

  fastify.post('/projects/:slug/releases', async (request, reply) => {
    const { slug } = projectParamsSchema.parse(request.params);
    const release = await createRelease(fastify.store, slug, createReleaseSchema.parse(request.body), uiActor);
    return reply.code(201).send(release);
  });

  fastify.get('/projects/:slug/releases/:id', async (request) => {
    const { slug, id } = releaseParamsSchema.parse(request.params);
    return getRelease(fastify.store, slug, id);
  });

  fastify.patch('/projects/:slug/releases/:id', async (request) => {
    const { slug, id } = releaseParamsSchema.parse(request.params);
    return updateRelease(fastify.store, slug, id, updateReleaseSchema.parse(request.body), uiActor);
  });

  fastify.delete('/projects/:slug/releases/:id', async (request) => {
    const { slug, id } = releaseParamsSchema.parse(request.params);
    return deleteRelease(fastify.store, slug, id, uiActor);
  });
}
