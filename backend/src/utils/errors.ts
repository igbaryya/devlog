import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';

/** Thrown by services; routes and MCP tools both map it to their own error shape. */
export class AppError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
  }
}

export const notFound = (what: string) => new AppError(404, `${what} not found`);
export const conflict = (message: string) => new AppError(409, message);
export const badRequest = (message: string) => new AppError(400, message);
/** A Markdown file on disk that can't be read as DevLog wrote it, usually after a hand edit. */
export const unreadable = (file: string, reason: string) => new AppError(422, `Can't read ${file}: ${reason}`);

export const describeIssues = (err: ZodError) => err.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ');

/** Keeps every error response in the `{ error }` shape the frontend client reads. */
export function errorHandler(err: FastifyError | Error, request: FastifyRequest, reply: FastifyReply) {
  if (err instanceof AppError) {
    return reply.code(err.statusCode).send({ error: err.message });
  }
  if (err instanceof ZodError) {
    return reply.code(400).send({ error: describeIssues(err), issues: err.issues });
  }
  request.log.error(err);
  const statusCode = (err as FastifyError).statusCode ?? 500;
  return reply.code(statusCode).send({ error: statusCode >= 500 ? 'Internal server error' : err.message });
}
