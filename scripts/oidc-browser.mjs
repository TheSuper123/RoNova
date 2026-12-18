import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright-core';
import { createApi } from '../apps/api/http.ts';
import { SimulatedPatronite } from '../apps/api/patronite.ts';
import { RoNova } from '../apps/api/service.ts';

const directory = await mkdtemp(join(tmpdir(), 'ronova-oidc-'));
const keyFile = join(directory, 'key.pem');
const certFile = join(directory, 'cert.pem');
const exchangeKey = randomBytes(32);
const clientId = 'test-client';
const clientSecret = randomBytes(16).toString('hex');
const service = new RoNova({ adapter: new SimulatedPatronite(), path: ':memory:', profile: 'demo', tier: 'pro' });
const usedAssertions = new Set();
const api = createApi(service, { key: exchangeKey, issue: async ({ account, nonce }) => {
  if (usedAssertions.has(nonce)) throw new Error('Already used');
  usedAssertions.add(nonce);
  return service.provisionSession(account);
} });
let browser, web, proxy, provider;

function json(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
}

try {
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost',
    '-keyout', keyFile, '-out', certFile], { stdio: 'ignore' });
  const tls = { key: await readFile(keyFile), cert: await readFile(certFile) };
  const proxyOptions = { ...tls };
  proxy = createServer(proxyOptions, (request, response) => {
    const upstream = httpRequest({ hostname: '127.0.0.1', port: 3001, path: request.url,
      method: request.method, headers: request.headers }, (result) => {
      response.writeHead(result.statusCode, result.headers);
      result.pipe(response);
    });
    upstream.on('error', () => response.writeHead(502).end());
    request.pipe(upstream);
  }).listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  const origin = `https://localhost:${proxy.address().port}`;
  const callback = origin + '/api/identity/callback';

  const signing = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...signing.publicKey.export({ format: 'jwk' }), kid: 'test-key', alg: 'RS256', use: 'sig' };
  const outstanding = new Map();
  let issuer;
  let corruptState = false;
  provider = createServer(tls, async (request, response) => {
    const url = new URL(request.url, issuer);
    if (url.pathname === '/.well-known/openid-configuration') {
      return json(response, { issuer, authorization_endpoint: issuer + '/authorize', token_endpoint: issuer + '/token',
        jwks_uri: issuer + '/jwks', response_types_supported: ['code'], subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'], code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic'] });
    }
    if (url.pathname === '/jwks') return json(response, { keys: [jwk] });
    if (url.pathname === '/authorize') {
      const fields = url.searchParams;
      const redirect = fields.get('redirect_uri');
      const challenge = fields.get('code_challenge');
      const nonce = fields.get('nonce');
      if (redirect !== callback || !challenge || !nonce || fields.get('scope') !== 'openid'
          || fields.get('client_id') !== clientId || fields.get('code_challenge_method') !== 'S256') {
        return json(response, { error: 'invalid_request' }, 400);
      }
      const code = randomBytes(16).toString('hex');
      outstanding.set(code, { challenge, nonce });
      const match = new URL(callback);
      match.searchParams.set('code', code);
      match.searchParams.set('state', corruptState ? 'different-state' : fields.get('state'));
      return response.writeHead(302, { Location: match.href }).end();
    }
    if (url.pathname === '/token' && request.method === 'POST') {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const fields = new URLSearchParams(Buffer.concat(chunks).toString());
      const code = fields.get('code');
      const pending = outstanding.get(code);
      outstanding.delete(code);
      const digest = createHash('sha256').update(fields.get('code_verifier') ?? '').digest('base64url');
      const basic = 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64');
      if (!pending || digest !== pending.challenge || fields.get('redirect_uri') !== callback ||
          (request.headers.authorization !== basic && fields.get('client_secret') !== clientSecret)) {
        return json(response, { error: 'invalid_grant' }, 400);
      }
      const now = Math.floor(Date.now() / 1000);
      const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
      const raw = encode({ alg: 'RS256', kid: jwk.kid }) + '.' + encode({
        iss: issuer, sub: 'oidc-test-account', aud: clientId, iat: now, exp: now + 60, nonce: pending.nonce,
      });
      const idToken = raw + '.' + sign('sha256', Buffer.from(raw), signing.privateKey).toString('base64url');
      return json(response, { token_type: 'Bearer', access_token: 'fixture-access-token', expires_in: 60, id_token: idToken });
    }
    json(response, { error: 'not_found' }, 404);
  }).listen(0, '127.0.0.1');
  await once(provider, 'listening');
  issuer = `https://localhost:${provider.address().port}`;

  api.listen(3000, '127.0.0.1');
  await once(api, 'listening');
  web = spawn(process.execPath, [
    'node_modules/next/dist/bin/next', 'start', 'apps/web', '-H', '127.0.0.1', '-p', '3001',
  ], { stdio: 'inherit', env: { ...process.env, RONOVA_WEB_ORIGIN: origin, NEXT_TELEMETRY_DISABLED: '1',
    NODE_EXTRA_CA_CERTS: certFile, RONOVA_OIDC_ISSUER: issuer, RONOVA_OIDC_CLIENT_ID: clientId,
    RONOVA_OIDC_CLIENT_SECRET: clientSecret, RONOVA_IDENTITY_EXCHANGE_KEY: exchangeKey.toString('base64url') } });
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await fetch('http://127.0.0.1:3001').catch(() => undefined);
    if (response?.ok) break;
    await delay(100);
  }

  const publicKey = execFileSync('openssl', ['x509', '-in', certFile, '-pubkey', '-noout']);
  const spki = execFileSync('openssl', ['pkey', '-pubin', '-outform', 'DER'], { input: publicKey });
  const pin = createHash('sha256').update(spki).digest('base64');
  browser = await chromium.launch({ executablePath: process.env.RONOVA_CHROMIUM ?? '/usr/bin/chromium',
    args: ['--ignore-certificate-errors-spki-list=' + pin] });
  const page = await browser.newPage();
  await page.goto(origin);
  await page.getByRole('link', { name: 'Continue with your identity provider' }).click();
  await page.getByText('Billing is currently unavailable.').waitFor();
  const cookies = await page.context().cookies(origin);
  const session = cookies.find(({ name }) => name === '__Host-ronova_session');
  assert.ok(session?.secure && session.httpOnly && session.sameSite === 'Strict');
  assert.ok(!cookies.some(({ name }) => name === '__Host-ronova_oidc'));
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('link', { name: 'Continue with your identity provider' }).waitFor();
  const revoked = await fetch('http://127.0.0.1:3000/v1/me/entitlements', {
    headers: { authorization: `Bearer ${session.value}` },
  });
  assert.equal(revoked.status, 401);
  corruptState = true;
  await page.getByRole('link', { name: 'Continue with your identity provider' }).click();
  await page.getByText('Sign-in did not complete.').waitFor();
  console.log('Local OIDC browser test passed: PKCE, signed ID token, session cookie, logout and invalid state.');
} finally {
  await browser?.close();
  if (web && web.exitCode === null && web.signalCode === null) {
    web.kill();
    await once(web, 'exit');
  }
  await Promise.all([api, proxy, provider].filter(Boolean).map((server) =>
    new Promise((resolve) => server.close(resolve))));
  service.close();
  await rm(directory, { recursive: true, force: true });
}
