import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';

/**
 * DevLog has no accounts: it runs on 127.0.0.1 for the developer at this machine.
 * What it does guard against is another site open in the same browser reaching the API — the pattern
 * apx-fb-sk-tenant uses:
 * - the Host must be a loopback name, which defeats DNS-rebinding pages;
 * - a browser Origin, when sent, must be a localhost origin;
 * - every write needs the `x-devlog: 1` header, which a cross-site page can only send after a CORS
 *   preflight, and nothing here answers preflights. MCP clients don't send that header, so a POST to `/mcp`
 *   instead requires a JSON body, which cross-site pages also cannot send without a preflight. DELETE /mcp
 *   (ending a session) has no body; cross-site DELETEs are preflighted too.
 */
export const LOCAL_HEADER = 'x-devlog';

const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const SAFE_METHODS = new Set(['GET', 'HEAD']);

export function rejectReason(request: FastifyRequest): string | null {
  const host = request.headers.host ?? '';
  if (!LOOPBACK_HOST.test(host)) return 'DevLog only answers on localhost';

  const origin = request.headers.origin;
  if (origin && !LOCAL_ORIGIN.test(origin)) return 'Cross-site requests are not allowed';

  if (SAFE_METHODS.has(request.method)) return null;
  if (request.url.split('?')[0] === '/mcp') {
    if (request.method === 'DELETE') return null;
    return request.headers['content-type']?.startsWith('application/json') ? null : 'MCP requests must be JSON';
  }
  return request.headers[LOCAL_HEADER] === '1' ? null : `Missing ${LOCAL_HEADER} header`;
}

async function localGuardImpl(fastify: FastifyInstance) {
  fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    const reason = rejectReason(request);
    if (reason) return reply.code(403).send({ error: reason });
  });
}

export const localGuard = fp(localGuardImpl, { name: 'local-guard' });
