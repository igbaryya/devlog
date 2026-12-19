import { FastifyInstance } from 'fastify';
import { projectParamsSchema } from '../schemas/projects';
import { createChangelogEntrySchema, updateChangelogEntrySchema, updateQuestionSchema } from '../schemas/records';
import {
  changelogParamsSchema,
  createSubtaskSchema,
  createTaskSchema,
  listTasksSchema,
  questionParamsSchema,
  renameGroupSchema,
  subtaskParamsSchema,
  taskParamsSchema,
  updateSubtaskSchema,
  updateTaskSchema,
} from '../schemas/tasks';
import {
  createChangelogEntry,
  createSubtask,
  createTask,
  deleteChangelogEntry,
  deleteQuestion,
  deleteSubtask,
  deleteTask,
  getTask,
  listTasks,
  renameGroup,
  updateChangelogEntry,
  updateQuestion,
  updateSubtask,
  updateTask,
} from '../services/tasks';
import { uiActor } from '../utils/actor';

export async function tasksRoutes(fastify: FastifyInstance) {
  fastify.get('/projects/:slug/tasks', async (request) => {
    const { slug } = projectParamsSchema.parse(request.params);
    return listTasks(fastify.store, slug, listTasksSchema.parse(request.query));
  });

  fastify.post('/projects/:slug/tasks', async (request, reply) => {
    const { slug } = projectParamsSchema.parse(request.params);
    const task = await createTask(fastify.store, slug, createTaskSchema.parse(request.body), uiActor);
    return reply.code(201).send(task);
  });

  fastify.get('/projects/:slug/tasks/:id', async (request) => {
    const { slug, id } = taskParamsSchema.parse(request.params);
    return getTask(fastify.store, slug, id);
  });

  fastify.patch('/projects/:slug/tasks/:id', async (request) => {
    const { slug, id } = taskParamsSchema.parse(request.params);
    return updateTask(fastify.store, slug, id, updateTaskSchema.parse(request.body), uiActor);
  });

  fastify.delete('/projects/:slug/tasks/:id', async (request) => {
    const { slug, id } = taskParamsSchema.parse(request.params);
    return deleteTask(fastify.store, slug, id, uiActor);
  });

  fastify.patch('/projects/:slug/task-groups', async (request) => {
    const { slug } = projectParamsSchema.parse(request.params);
    return renameGroup(fastify.store, slug, renameGroupSchema.parse(request.body), uiActor);
  });

  fastify.post('/projects/:slug/tasks/:id/subtasks', async (request, reply) => {
    const { slug, id } = taskParamsSchema.parse(request.params);
    const task = await createSubtask(fastify.store, slug, id, createSubtaskSchema.parse(request.body).title, uiActor);
    return reply.code(201).send(task);
  });

  fastify.patch('/projects/:slug/tasks/:id/subtasks/:subtaskId', async (request) => {
    const { slug, id, subtaskId } = subtaskParamsSchema.parse(request.params);
    return updateSubtask(fastify.store, slug, id, subtaskId, updateSubtaskSchema.parse(request.body), uiActor);
  });

  fastify.delete('/projects/:slug/tasks/:id/subtasks/:subtaskId', async (request) => {
    const { slug, id, subtaskId } = subtaskParamsSchema.parse(request.params);
    return deleteSubtask(fastify.store, slug, id, subtaskId, uiActor);
  });

  fastify.post('/projects/:slug/tasks/:id/changelog', async (request, reply) => {
    const { slug, id } = taskParamsSchema.parse(request.params);
    const task = await createChangelogEntry(fastify.store, slug, id, createChangelogEntrySchema.parse(request.body), uiActor);
    return reply.code(201).send(task);
  });

  fastify.patch('/projects/:slug/tasks/:id/changelog/:entryId', async (request) => {
    const { slug, id, entryId } = changelogParamsSchema.parse(request.params);
    return updateChangelogEntry(fastify.store, slug, id, entryId, updateChangelogEntrySchema.parse(request.body), uiActor);
  });

  fastify.delete('/projects/:slug/tasks/:id/changelog/:entryId', async (request) => {
    const { slug, id, entryId } = changelogParamsSchema.parse(request.params);
    return deleteChangelogEntry(fastify.store, slug, id, entryId, uiActor);
  });

  // Agents ask over MCP; here the developer answers, or deletes a question.
  fastify.patch('/projects/:slug/tasks/:id/questions/:questionId', async (request) => {
    const { slug, id, questionId } = questionParamsSchema.parse(request.params);
    return updateQuestion(fastify.store, slug, id, questionId, updateQuestionSchema.parse(request.body), uiActor);
  });

  fastify.delete('/projects/:slug/tasks/:id/questions/:questionId', async (request) => {
    const { slug, id, questionId } = questionParamsSchema.parse(request.params);
    return deleteQuestion(fastify.store, slug, id, questionId, uiActor);
  });
}
