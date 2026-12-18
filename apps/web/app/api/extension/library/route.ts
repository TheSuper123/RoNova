import { NextRequest, NextResponse } from 'next/server';
import { apiOrigin, webMode } from '../../../identity-config';

function cors(request: NextRequest) {
  const mode = webMode();
  if (!mode || request.headers.get('host') !== new URL(mode.origin).host) return null;
  const extensionId = process.env.RONOVA_EXTENSION_ID;
  const origin = request.headers.get('origin');
  const headers: Record<string, string> = { 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin && origin !== mode.origin) {
    const expected = extensionId && /^[a-p]{32}$/.test(extensionId) ? 'chrome-extension://' + extensionId : null;
    if (origin !== expected) return null;
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
  }
  return headers;
}

export function OPTIONS(request: NextRequest) {
  const headers = cors(request);
  return new NextResponse(null, { status: headers ? 204 : 403, headers: headers ?? undefined });
}

async function handler(request: NextRequest) {
  const headers = cors(request);
  if (!headers) return NextResponse.json({ error: 'Origin rejected.' }, { status: 403 });
  const auth = request.headers.get('authorization');
  if (!auth || !/^Bearer [A-Za-z0-9_-]{43}$/.test(auth)) {
    return NextResponse.json({ error: 'A library sync token is required.' }, { status: 401, headers });
  }
  try {
    let body;
    if (request.method === 'POST') {
      const reader = request.body?.getReader();
      let length = 0;
      const chunks: Uint8Array[] = [];
      while (reader) {
        const part = await reader.read();
        if (part.done) break;
        length += part.value.byteLength;
        if (length > 262_144) {
          await reader.cancel();
          return NextResponse.json({ error: 'Sync request is too large.' }, { status: 413, headers });
        }
        chunks.push(part.value);
      }
      body = Buffer.concat(chunks).toString('utf8');
    }
    const result = await fetch(apiOrigin + '/v1/sync/library', {
      method: request.method, headers: { authorization: auth, 'Content-Type': 'application/json' },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3000), body,
    });
    return new NextResponse(await result.text(), { status: result.status,
      headers: { ...headers, 'Content-Type': 'application/json' } });
  } catch {
    return NextResponse.json({ error: 'Sync is unavailable.' }, { status: 503, headers });
  }
}

export { handler as GET, handler as POST };
