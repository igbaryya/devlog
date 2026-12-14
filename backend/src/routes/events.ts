import type { ServerResponse } from 'http';
import { FastifyInstance } from 'fastify';

const HEARTBEAT_MS = 25_000;

/** Server-sent events: `project` with a slug, each time that project's files change on disk. */
export async function eventsRoutes(fastify: FastifyInstance) {
  const streams = new Set<ServerResponse>();
  const send = (text: string) => streams.forEach((stream) => stream.write(text));

  const unsubscribe = fastify.watcher.subscribe((slug) => send(`event: project\ndata: ${JSON.stringify({ slug })}\n\n`));
  const heartbeat = setInterval(send, HEARTBEAT_MS, ': still here\n\n');

  // Open streams would keep the server from closing.
  fastify.addHook('preClose', async () => {
    unsubscribe();
    clearInterval(heartbeat);
    streams.forEach((stream) => stream.end());
  });

  fastify.get('/events', (request, reply) => {
    reply.hijack();
    reply.raw.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    reply.raw.write(': connected\n\n');
    streams.add(reply.raw);
    request.raw.on('close', () => streams.delete(reply.raw));
  });
}
