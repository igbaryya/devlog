import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildTestApp } from '../test/helpers';

describe('local guard', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves reads on localhost without any login', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health', headers: { host: '127.0.0.1:4200' } });
    expect(res.statusCode).toBe(200);
  });

  it('refuses a non-loopback Host, which is what a DNS-rebinding page would send', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health', headers: { host: 'evil.example:4200' } });
    expect(res.statusCode).toBe(403);
  });

  it('refuses requests from another site\'s origin', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health', headers: { origin: 'https://evil.example' } });
    expect(res.statusCode).toBe(403);
  });

  it('accepts the local frontend origin', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health', headers: { origin: 'http://localhost:5193' } });
    expect(res.statusCode).toBe(200);
  });

  it('requires the x-devlog header on writes', async () => {
    const without = await app.inject({ method: 'POST', url: '/api/projects' });
    expect(without.statusCode).toBe(403);
    expect(without.json().error).toBe('Missing x-devlog header');
  });

  it('lets MCP clients post JSON to /mcp without the header, but nothing else', async () => {
    const form = await app.inject({ method: 'POST', url: '/mcp', headers: { 'content-type': 'text/plain' }, payload: '{}' });
    expect(form.statusCode).toBe(403);
  });
});
