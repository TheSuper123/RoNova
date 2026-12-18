import { verifyIdentity } from '../../packages/shared/identity-assertion.ts';
import type { ApiObservation } from './metrics.ts';
import { RequestBudget } from './limits.ts';
import { createServer, type IncomingMessage } from 'node:http';
import { parseWorkspace, type Workspace } from '../../packages/shared/workspace.ts';
import type { PostgresRoNova } from './postgres.ts';
import { RequestError, type RoNova } from './service.ts';

async function readObject(request: IncomingMessage, limit = 32_768): Promise<Record<string, unknown>> {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new RequestError(415, 'Expected application/json');
  }
  const chunks: Buffer[] = [];
  let size = 0;
  // Preserve the connection until the server can send an error response.
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) throw new RequestError(413, 'Request too large');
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

function revisionNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function createApi(service: RoNova | PostgresRoNova, identity?: {
  key: Buffer; issue: (assertion: { account: string; nonce: string; expires: number }) => Promise<string>;
}, observe?: (observation: ApiObservation) => void) {
  const requestBudget = new RequestBudget({ maximum: 180, windowMs: 60_000, capacity: 4096 });
  return createServer({ requestTimeout: 15_000 }, async (request, response) => {
    const started = performance.now();
    response.once('finish', () => observe?.({ status: response.statusCode, durationMs: performance.now() - started }));
    response.setHeader('content-type', 'application/json; charset=utf-8');
    response.setHeader('cache-control', 'no-store');
    response.setHeader('x-content-type-options', 'nosniff');
    try {
      if (request.headers.origin) throw new RequestError(403, 'Cross-origin access disabled');
      const route = `${request.method} ${request.url}`;
      if (route === 'GET /v1/status') {
        await service.checkReadiness();
        return response.end(JSON.stringify({ status: 'ok' }));
      }
      const wait = requestBudget.consume(request.socket.remoteAddress ?? 'unknown', Date.now());
      if (wait) {
        response.setHeader('retry-after', String(wait));
        throw new RequestError(429, 'Too many requests');
      }
      if (route === 'POST /v1/identity/exchange' && identity) {
        const { assertion } = await readObject(request, 1024);
        const verified = typeof assertion === 'string' && verifyIdentity(assertion, identity.key);
        if (!verified) throw new RequestError(401, 'Invalid or expired identity exchange');
        const token = await identity.issue(verified);
        return response.end(JSON.stringify({ token }));
      }
      if (route === 'GET /v1/sync/library' || route === 'POST /v1/sync/library') {
        const account = await service.authenticate(request.headers.authorization, 'workspace');
        if (route.startsWith('GET')) {
          const snapshot = await service.currentWorkspace(account);
          return response.end(JSON.stringify({ version: snapshot.version, games: snapshot.data.games ?? [] }));
        }
        const { baseVersion, games } = await readObject(request, 262_144);
        if (!revisionNumber(baseVersion) || games === undefined) throw new RequestError(400, 'Invalid sync request');
        let data;
        try { data = parseWorkspace({ notes: '', games }); }
        catch { throw new RequestError(400, 'Invalid library data'); }
        const snapshot = await service.syncLibrary(account, baseVersion, data.games!);
        return response.end(JSON.stringify({ version: snapshot.version, games: snapshot.data.games ?? [] }));
      }
      const account = await service.authenticate(request.headers.authorization);
      let result: unknown;
      switch (route) {
        case 'POST /v1/account/pair-workspace':
          result = { token: await service.provisionWorkspaceSession(account) };
          break;
        case 'POST /v1/account/revoke-workspace-sessions':
          await service.revokeWorkspaceSessions(account);
          response.statusCode = 204;
          return response.end();
        case 'GET /v1/me/entitlements':
          result = await service.entitlements(account);
          break;
        case 'POST /v1/billing/link': {
          const { code } = await readObject(request);
          if (typeof code !== 'string' || !code || code.length > 1024) {
            throw new RequestError(400, 'Invalid link code');
          }
          result = await service.link(account, code);
          break;
        }
        case 'GET /v1/workspace':
          result = await service.currentWorkspace(account);
          break;
        case 'GET /v1/workspace/revisions':
          result = await service.history(account);
          break;
        case 'POST /v1/workspace/sync': {
          const { notes, baseVersion, data } = await readObject(request, 262_144);
          if (!revisionNumber(baseVersion)) throw new RequestError(400, 'Invalid base revision');
          let workspace: Workspace;
          try {
            workspace = parseWorkspace(data === undefined ? { notes } : data);
          } catch {
            throw new RequestError(400, 'Invalid workspace data');
          }
          result = await service.sync(account, baseVersion, workspace);
          break;
        }
        case 'POST /v1/workspace/restore': {
          const { version, baseVersion } = await readObject(request);
          if (!revisionNumber(version) || version === 0 || !revisionNumber(baseVersion)) {
            throw new RequestError(400, 'Invalid revision');
          }
          result = await service.restore(account, version, baseVersion);
          break;
        }
        case 'POST /v1/account/revoke-session':
          await service.revokeSession(request.headers.authorization);
          response.statusCode = 204;
          return response.end();
        case 'POST /v1/account/revoke-sessions':
          await service.revokeSessions(account);
          response.statusCode = 204;
          return response.end();
        case 'POST /v1/account/export':
          result = await service.export(account);
          break;
        case 'DELETE /v1/account':
          await service.delete(account);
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
