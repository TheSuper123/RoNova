import { NextRequest, NextResponse } from 'next/server';
import {
  authorizationCodeGrant, buildAuthorizationUrl, calculatePKCECodeChallenge, discovery,
  enableNonRepudiationChecks, randomNonce, randomPKCECodeVerifier, randomState,
  type Configuration,
} from 'openid-client';
import { decodeExchangeSecret, signIdentity } from '../../../../../../packages/shared/identity-assertion';
import { apiOrigin, secureSession, webMode } from '../../../identity-config';

const transaction = '__Host-ronova_oidc';
const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
const cookieSettings = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/' };
let discovered: Promise<Configuration> | undefined;

function configuration() {
  const { RONOVA_OIDC_ISSUER: issuer, RONOVA_OIDC_CLIENT_ID: id, RONOVA_OIDC_CLIENT_SECRET: secret } = process.env;
  if (!issuer || !id || !secret || !process.env.RONOVA_IDENTITY_EXCHANGE_KEY) throw new Error('Identity is unconfigured');
  const url = new URL(issuer);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('Invalid identity issuer');
  }
  discovered ??= discovery(url, id, secret, undefined, { execute: [enableNonRepudiationChecks] }).catch((error) => {
    discovered = undefined;
    throw error;
  });
  return discovered;
}

export async function GET(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const mode = webMode();
  if (!mode?.secure || request.headers.get('host') !== new URL(mode.origin).host) {
    return NextResponse.json({ error: 'Sign-in unavailable.' }, { status: 404, headers });
  }
  const callback = new URL('/api/identity/callback', mode.origin);
  const { action } = await context.params;
  try {
    if (action === 'start') {
      const verifier = randomPKCECodeVerifier();
      const state = randomState();
      const nonce = randomNonce();
      const challenge = await calculatePKCECodeChallenge(verifier);
      const target = buildAuthorizationUrl(await configuration(), {
        redirect_uri: callback.href,
        scope: 'openid',
        state, nonce, code_challenge: challenge, code_challenge_method: 'S256',
      });
      const response = NextResponse.redirect(target, { headers });
      response.cookies.set(transaction, Buffer.from(JSON.stringify({ verifier, state, nonce })).toString('base64url'),
        { ...cookieSettings, maxAge: 600 });
      return response;
    }

    if (action !== 'callback') return NextResponse.json({ error: 'Unknown action.' }, { status: 404, headers });
    const cookie = request.cookies.get(transaction)?.value;
    if (!cookie || cookie.length > 1024) throw new Error('Missing OIDC transaction');
    const { verifier, state, nonce } = JSON.parse(Buffer.from(cookie, 'base64url').toString('utf8'));
    if (![verifier, state, nonce].every((field) => typeof field === 'string' && field.length >= 32)) {
      throw new Error('Invalid OIDC transaction');
    }
    callback.search = request.nextUrl.search;
    const tokens = await authorizationCodeGrant(await configuration(), callback, {
      pkceCodeVerifier: verifier, expectedState: state, expectedNonce: nonce, idTokenExpected: true,
    });
    const claims = tokens.claims();
    if (!claims || typeof claims.iss !== 'string' || typeof claims.sub !== 'string' || !claims.sub) {
      throw new Error('Missing OIDC identity');
    }
    const assertion = signIdentity(claims.iss, claims.sub,
      decodeExchangeSecret(process.env.RONOVA_IDENTITY_EXCHANGE_KEY ?? ''));
    const exchange = await fetch(apiOrigin + '/v1/identity/exchange', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assertion }), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3000),
    });
    if (!exchange.ok) throw new Error('Session exchange failed');
    const { token } = await exchange.json();
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('Invalid session response');
    const response = NextResponse.redirect(new URL('/', mode.origin), { headers });
    response.cookies.set(secureSession, token, { ...cookieSettings, sameSite: 'strict', maxAge: 3600 });
    response.cookies.set(transaction, '', { ...cookieSettings, maxAge: 0 });
    return response;
  } catch {
    const response = NextResponse.redirect(new URL('/?signin=failed', mode.origin), { headers });
    response.cookies.set(transaction, '', { ...cookieSettings, maxAge: 0 });
    return response;
  }
}
