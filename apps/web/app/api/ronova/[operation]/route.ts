import { NextRequest, NextResponse } from 'next/server';

import { apiOrigin, webMode } from '../../../identity-config';

const operations = {
  entitlements: ['GET', 'me/entitlements'],
  link: ['POST', 'billing/link'],
  workspace: ['GET', 'workspace'],
  sync: ['POST', 'workspace/sync'],
  history: ['GET', 'workspace/revisions'],
  restore: ['POST', 'workspace/restore'],
  export: ['POST', 'account/export'],
  delete: ['DELETE', 'account'],
  revoke: ['POST', 'account/revoke-sessions'],
  pair: ['POST', 'account/pair-workspace'],
  revokeSync: ['POST', 'account/revoke-workspace-sessions'],
} as const;

const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

async function readBody(request: NextRequest, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return undefined;
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const item = await reader.read();
      if (item.done) return Buffer.concat(parts).toString('utf8');
      size += item.value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new RangeError('Body too large');
      }
      parts.push(item.value);
    }
  } finally {
    reader.releaseLock();
  }
}

async function handler(request: NextRequest, context: { params: Promise<{ operation: string }> }) {
  const mode = webMode();
  if (!mode || request.headers.get('host') !== new URL(mode.origin).host) {
    return json('This service is unavailable.', 404);
  }
  const cookieName = mode.cookie;
  if (request.method !== 'GET' && request.headers.get('origin') !== mode.origin) {
    return json('Cross-origin request rejected.', 403);
  }
  const { operation } = await context.params;
  try {
    if (operation === 'logout' && request.method === 'POST') {
      const token = request.cookies.get(cookieName)?.value;
      if (token) {
        const revoked = await fetch(apiOrigin + '/v1/account/revoke-session', {
          method: 'POST', headers: { authorization: `Bearer ${token}` },
          cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3000),
        });
        if (!revoked.ok && revoked.status !== 401) return json('Sign-out unavailable.', 503);
      }
      const response = new NextResponse(null, { status: 204, headers });
      response.cookies.delete(cookieName);
      return response;
    }

    if (operation === 'login' && request.method === 'POST' && !mode.secure) {
      let token: unknown;
      try {
        token = JSON.parse((await readBody(request, 1024)) ?? '').token;
      } catch {
        return json('Invalid demo token.', 400);
      }
      if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
        return json('Invalid demo token.', 400);
      }
      const result = await fetch(apiOrigin + '/v1/me/entitlements', {
        headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(3000),
        cache: 'no-store', redirect: 'error',
      });
      if (!result.ok) return json('Demo session unavailable.', result.status === 401 ? 401 : 503);
      const response = new NextResponse(null, { status: 204, headers });
      response.cookies.set(cookieName, token, { httpOnly: true, sameSite: 'strict', path: '/', maxAge: 3600 });
      return response;
    }

    if (!Object.hasOwn(operations, operation) || (mode.secure && operation === 'link')) return json('Unknown operation.', 404);
    const [method, path] = operations[operation as keyof typeof operations];
    if (request.method !== method) return json('Method not allowed.', 405);
    const token = request.cookies.get(cookieName)?.value;
    if (!token) return json('Sign in to your demo session.', 401);
    const body = method === 'POST' ? await readBody(request, 262_144) : undefined;
    const result = await fetch(apiOrigin + '/v1/' + path, {
      method, body, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(3000),
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    });
    const response = new NextResponse(result.status === 204 ? null : await result.text(), {
      status: result.status, headers: { ...headers, 'Content-Type': 'application/json' },
    });
    if (result.status === 401 || (result.ok && (operation === 'delete' || operation === 'revoke'))) {
      response.cookies.delete(cookieName);
    }
    return response;
  } catch (error) {
    if (error instanceof RangeError) return json('Request too large.', 413);
    return json('RoNova API is unavailable.', 503);
  }
}

export { handler as GET, handler as POST, handler as DELETE };
