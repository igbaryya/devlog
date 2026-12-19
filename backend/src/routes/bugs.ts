import { FastifyInstance } from 'fastify';
import { bugChangelogParamsSchema, bugParamsSchema, bugQuestionParamsSchema, createBugSchema, listBugsSchema, updateBugSchema } from '../schemas/bugs';
import { projectParamsSchema } from '../schemas/projects';
import { createChangelogEntrySchema, updateChangelogEntrySchema, updateQuestionSchema } from '../schemas/records';
import {
  createBug,
  createBugChangelogEntry,
  deleteBug,
  deleteBugChangelogEntry,
  deleteBugQuestion,
  getBug,
  listBugs,
  updateBug,
  updateBugChangelogEntry,
  updateBugQuestion,
} from '../services/bugs';
import { uiActor } from '../utils/actor';

export async function bugsRoutes(fastify: FastifyInstance) {
  fastify.get('/projects/:slug/bugs', async (request) => {
    const { slug } = projectParamsSchema.parse(request.params);
    return listBugs(fastify.store, slug, listBugsSchema.parse(request.query));
  });

  fastify.post('/projects/:slug/bugs', async (request, reply) => {
    const { slug } = projectParamsSchema.parse(request.params);
    const bug = await createBug(fastify.store, slug, createBugSchema.parse(request.body), uiActor);
    return reply.code(201).send(bug);
  });

  fastify.get('/projects/:slug/bugs/:id', async (request) => {
    const { slug, id } = bugParamsSchema.parse(request.params);
    return getBug(fastify.store, slug, id);
  });

  fastify.patch('/projects/:slug/bugs/:id', async (request) => {
    const { slug, id } = bugParamsSchema.parse(request.params);
    return updateBug(fastify.store, slug, id, updateBugSchema.parse(request.body), uiActor);
  });

  fastify.delete('/projects/:slug/bugs/:id', async (request) => {
    const { slug, id } = bugParamsSchema.parse(request.params);
    return deleteBug(fastify.store, slug, id, uiActor);
  });

  fastify.post('/projects/:slug/bugs/:id/changelog', async (request, reply) => {
    const { slug, id } = bugParamsSchema.parse(request.params);
    const bug = await createBugChangelogEntry(fastify.store, slug, id, createChangelogEntrySchema.parse(request.body), uiActor);
    return reply.code(201).send(bug);
  });

  fastify.patch('/projects/:slug/bugs/:id/changelog/:entryId', async (request) => {
    const { slug, id, entryId } = bugChangelogParamsSchema.parse(request.params);
    return updateBugChangelogEntry(fastify.store, slug, id, entryId, updateChangelogEntrySchema.parse(request.body), uiActor);
  });

  fastify.delete('/projects/:slug/bugs/:id/changelog/:entryId', async (request) => {
    const { slug, id, entryId } = bugChangelogParamsSchema.parse(request.params);
    return deleteBugChangelogEntry(fastify.store, slug, id, entryId, uiActor);
  });

  // Agents ask over MCP; here the developer answers, or deletes a question.
  fastify.patch('/projects/:slug/bugs/:id/questions/:questionId', async (request) => {
    const { slug, id, questionId } = bugQuestionParamsSchema.parse(request.params);
    return updateBugQuestion(fastify.store, slug, id, questionId, updateQuestionSchema.parse(request.body), uiActor);
  });

  fastify.delete('/projects/:slug/bugs/:id/questions/:questionId', async (request) => {
    const { slug, id, questionId } = bugQuestionParamsSchema.parse(request.params);
    return deleteBugQuestion(fastify.store, slug, id, questionId, uiActor);
  });
}
