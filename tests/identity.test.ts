import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { decodeExchangeSecret, signIdentity, verifyIdentity } from '../packages/shared/identity-assertion.ts';
import { createApi } from '../apps/api/http.ts';
import { SimulatedPatronite } from '../apps/api/patronite.ts';
import { RoNova } from '../apps/api/service.ts';

const key = decodeExchangeSecret(Buffer.alloc(32, 7).toString('base64url'));

test('identity exchange claims expire and issuer namespaces account IDs', () => {
  const valid = signIdentity('https://id.example', 'user', key, 1000);
  const claims = verifyIdentity(valid, key, 1001);
  assert.ok(claims);
  assert.equal(verifyIdentity(valid, key, 21000), null);
  assert.equal(verifyIdentity(valid, Buffer.alloc(32, 8), 1001), null);
  const other = verifyIdentity(signIdentity('https://different.example', 'user', key, 1000), key, 1100);
  assert.notEqual(claims.account, other?.account);
  assert.throws(() => decodeExchangeSecret('short'));
});

test('server issues an authenticated session only for a valid identity exchange assertion', async (t) => {
  const api = new RoNova({ adapter: new SimulatedPatronite(), path: ':memory:', profile: 'demo', tier: 'pro' });
  const server = createApi(api, { key, issue: async (claims) => api.provisionSession(claims.account) });
  server.listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve) => server.close(() => { api.close(); resolve(); })));
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/v1/`;
  const exchange = (assertion: string) => fetch(base + 'identity/exchange', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ assertion }),
  });
  const invalid = await exchange(signIdentity('https://id.example', 'user', Buffer.alloc(32, 8)));
  assert.equal(invalid.status, 401);
  const accepted = await exchange(signIdentity('https://id.example', 'user', key));
  assert.equal(accepted.status, 200);
  const { token } = await accepted.json();
  const result = await fetch(base + 'me/entitlements', { headers: { authorization: `Bearer ${token}` } });
  assert.equal(result.status, 200);
  assert.equal((await result.json()).pro, false);
});
