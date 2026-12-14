import { randomUUID } from 'crypto';
import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { buildMcpServer } from '../mcp/server';
import { closeAllSessions, closeSession, getSession, openSession, sweepIdle, touchSession } from '../mcp/sessions';

/**
 * Streamable HTTP MCP endpoint with sessions, so Settings can show which agents are connected.
 * `initialize` opens a session and returns its id in `Mcp-Session-Id`; every later request carries it. An unknown
 * id gets a 404, which tells the client to initialize again (e.g. after DevLog restarted).
 * The local guard has already checked Host, Origin and (for POST) the JSON body.
 */

const SESSION_HEADER = 'mcp-session-id';

const rpcError = (reply: FastifyReply, status: number, message: string) =>
  reply.code(status).send({ jsonrpc: '2.0', error: { code: -32000, message }, id: null });

const isToolCall = (body: unknown) => (body as { method?: string } | undefined)?.method === 'tools/call';

export async function mcpRoutes(fastify: FastifyInstance) {
  fastify.addHook('onClose', closeAllSessions);

  fastify.post('/mcp', async (request, reply) => {
    const id = request.headers[SESSION_HEADER] as string | undefined;
    if (id) {
      const session = getSession(id);
      if (!session) return rpcError(reply, 404, 'Session not found — initialize a new one');
      touchSession(id, isToolCall(request.body));
      return handOver(session.transport, request, reply);
    }
    if (!isInitializeRequest(request.body)) return rpcError(reply, 400, 'No session: send initialize first');

    sweepIdle();
    const transport = await startSession(fastify, request);
    return handOver(transport, request, reply);
  });

  // Server-to-client stream (GET) and session end (DELETE) both need an existing session.
  const withSession = async (request: FastifyRequest, reply: FastifyReply) => {
    const session = getSession((request.headers[SESSION_HEADER] as string | undefined) ?? '');
    if (!session) return rpcError(reply, 404, 'Session not found');
    return handOver(session.transport, request, reply);
  };
  fastify.get('/mcp', withSession);
  fastify.delete('/mcp', withSession);
}

async function startSession(fastify: FastifyInstance, request: FastifyRequest): Promise<StreamableHTTPServerTransport> {
  const { clientInfo } = (request.body as { params: { clientInfo?: { name: string; version: string } } }).params;
  const server = buildMcpServer(fastify.store, clientInfo?.name ?? null);
  const transport: StreamableHTTPServerTransport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
    enableJsonResponse: true,
    onsessioninitialized: (sessionId) =>
      openSession(sessionId, {
        transport,
        server,
        client: clientInfo ? { name: clientInfo.name, version: clientInfo.version } : null,
        userAgent: request.headers['user-agent'] ?? null,
      }),
    onsessionclosed: (sessionId) => closeSession(sessionId),
  });
  transport.onclose = () => closeSession(transport.sessionId);
  await server.connect(transport);
  return transport;
}

async function handOver(transport: StreamableHTTPServerTransport, request: FastifyRequest, reply: FastifyReply) {
  reply.hijack();
  await transport.handleRequest(request.raw, reply.raw, request.body);
}
