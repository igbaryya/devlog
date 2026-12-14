import { FastifyInstance } from 'fastify';
import { hookEventSchema } from '../schemas/hooks';
import { answerHook } from '../services/unrecorded';

/** Claude Code sends the whole file along with every edit. */
const BODY_LIMIT = 32 * 1024 * 1024;

export async function hooksRoutes(fastify: FastifyInstance) {
  fastify.post('/hooks/claude-code', { bodyLimit: BODY_LIMIT }, async (request) => answerHook(fastify.store, hookEventSchema.parse(request.body)));
}
