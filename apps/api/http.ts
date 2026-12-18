import { createServer, type IncomingMessage } from 'node:http';
import { RequestError, type RoNova } from './service.ts';

async function readObject(request: IncomingMessage): Promise<Record<string, unknown>> {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new RequestError(415, 'Expected application/json');
  }
  const chunks: Buffer[] = [];
  let size = 0;
  // Preserve the connection until the server can send an error response.
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 32_768) throw new RequestError(413, 'Request too large');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {
    // All invalid JSON bodies receive the same response.
  }
  throw new RequestError(400, 'Expected a JSON object');
}

export function createApi(service: RoNova) {
  return createServer({ requestTimeout: 15_000 }, async (request, response) => {
    response.setHeader('content-type', 'application/json; charset=utf-8');
    response.setHeader('cache-control', 'no-store');
    response.setHeader('x-content-type-options', 'nosniff');
    try {
      if (request.headers.origin) throw new RequestError(403, 'Cross-origin access disabled');
      const route = `${request.method} ${request.url}`;
      if (route === 'GET /v1/status') return response.end(JSON.stringify({ status: 'ok' }));
      const account = service.authenticate(request.headers.authorization);
      let result: unknown;
      switch (route) {
        case 'GET /v1/me/entitlements':
          result = service.entitlements(account);
          break;
        case 'POST /v1/billing/link': {
          const { code } = await readObject(request);
          if (typeof code !== 'string' || !code || code.length > 1024) {
            throw new RequestError(400, 'Invalid link code');
          }
          result = await service.link(account, code);
          break;
        }
        case 'GET /v1/workspace/revisions':
          result = service.history(account);
          break;
        case 'POST /v1/workspace/sync': {
          const { notes, baseVersion } = await readObject(request);
          if (typeof notes !== 'string' || notes.length > 10_000 ||
            typeof baseVersion !== 'number' || !Number.isSafeInteger(baseVersion) || baseVersion < 0) {
            throw new RequestError(400, 'Invalid notes or base revision');
          }
          result = service.sync(account, baseVersion, notes);
          break;
        }
        case 'POST /v1/account/export':
          result = service.export(account);
          break;
        case 'DELETE /v1/account':
          service.delete(account);
          response.statusCode = 204;
          return response.end();
        default:
          throw new RequestError(404, 'Route not found');
      }
      response.end(JSON.stringify(result));
    } catch (error) {
      response.statusCode = error instanceof RequestError ? error.status : 503;
      response.end(JSON.stringify({
        error: error instanceof RequestError ? error.message : 'Service temporarily unavailable',
      }));
      request.resume();
    }
  });
}
