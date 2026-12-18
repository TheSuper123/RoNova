import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { createApi } from '../apps/api/http.ts';
import { SimulatedPatronite, type Patronage } from '../apps/api/patronite.ts';
import { RoNova } from '../apps/api/service.ts';

const firstPayment = { id: 'one', tier: 'pro', state: 'paid', startsAt: 10, endsAt: 30 } as const;

async function fixture(t: TestContext) {
  let now = 15;
  const adapter = new SimulatedPatronite();
  const api = new RoNova({ adapter, path: ':memory:', profile: 'creator', tier: 'pro', now: () => now });
  const server = createApi(api).listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => {
      api.close();
      if (error) reject(error);
      else resolve();
    });
  }));
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/v1`;
  const token = api.provisionSession('alice');
  const other = api.provisionSession('bob');
  function publish(version: number, payments: Patronage['payments'], renewal: Patronage['renewal'] = 'enabled') {
    adapter.setPatronage({ patronId: 'patron', profile: 'creator', version, renewal, payments });
  }
  async function request(path: string, method = 'GET', body?: object, bearer = token) {
    const response = await fetch(base + path, {
      method,
      headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  }
  return { api, adapter, publish, request, other, advance: (timestamp: number) => { now = timestamp; } };
}

test('linking requires provider proof, payment confirmation and the configured tier', async (t) => {
  const { adapter, api, publish, request, other } = await fixture(t);
  publish(1, [{ ...firstPayment, state: 'pending' }]);
  const code = adapter.issueLink('alice', 'patron');
  assert.equal((await request('/billing/link', 'POST', { code }, other)).status, 400);
  const linked = await request('/billing/link', 'POST', { code });
  assert.equal(linked.status, 200);
  assert.equal(linked.data.pro, false);
  assert.equal((await request('/billing/link', 'POST', { code })).status, 400);
  assert.equal((await request('/workspace/sync', 'POST', { baseVersion: 0, notes: 'x', pro: true })).status, 403);
  publish(2, [{ ...firstPayment, tier: 'other' }]);
  await api.reconcile();
  assert.equal((await request('/me/entitlements')).data.pro, false);
  publish(3, [firstPayment]);
  assert.deepEqual(await api.reconcile(), { checked: 1, failed: 0 });
  assert.equal((await request('/me/entitlements')).data.validUntil, 30);
});

test('one patronage cannot be claimed by two accounts concurrently', async (t) => {
  const { adapter, publish, request, other } = await fixture(t);
  publish(1, [firstPayment]);
  const results = await Promise.all([
    request('/billing/link', 'POST', { code: adapter.issueLink('alice', 'patron') }),
    request('/billing/link', 'POST', { code: adapter.issueLink('bob', 'patron') }, other),
  ]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
});

test('renewal, cancellation, refunds and expiry use the confirmed periods', async (t) => {
  const { adapter, api, publish, request, advance } = await fixture(t);
  publish(1, [firstPayment]);
  await request('/billing/link', 'POST', { code: adapter.issueLink('alice', 'patron') });
  const extension = { ...firstPayment, id: 'two', startsAt: 30, endsAt: 60 };
  publish(2, [firstPayment, extension], 'cancelled');
  await api.reconcile();
  advance(30);
  assert.deepEqual((await request('/me/entitlements')).data, {
    linked: true, pro: true, validUntil: 60, renewal: 'cancelled',
  });
  publish(3, [firstPayment, { ...extension, state: 'refunded' }], 'cancelled');
  await api.reconcile();
  publish(2, [firstPayment, extension]);
  await api.reconcile();
  assert.equal((await request('/me/entitlements')).data.pro, false);
  publish(4, [{ ...extension, state: 'paid' }]);
  await api.reconcile();
  assert.equal((await request('/me/entitlements')).data.pro, true);
  advance(60);
  assert.equal((await request('/me/entitlements')).data.pro, false);
});

test('workspace checks ownership and revision, and export survives expiry', async (t) => {
  const { adapter, publish, request, other, advance } = await fixture(t);
  publish(1, [firstPayment]);
  await request('/billing/link', 'POST', { code: adapter.issueLink('alice', 'patron') });
  assert.equal((await request('/workspace/sync', 'POST', { notes: 'private', baseVersion: 0 })).status, 200);
  assert.equal((await request('/workspace/sync', 'POST', { notes: 'stale', baseVersion: 0 })).status, 409);
  assert.equal((await request('/workspace/revisions', 'GET', undefined, other)).status, 403);
  assert.deepEqual((await request('/account/export', 'POST', undefined, other)).data.revisions, []);
  advance(30);
  assert.equal((await request('/workspace/revisions')).status, 403);
  assert.equal((await request('/account/export', 'POST')).data.revisions[0].data.notes, 'private');
  assert.equal((await request('/account', 'DELETE')).status, 204);
  assert.equal((await request('/account/export', 'POST')).status, 401);
});

test('invalid provider data does not erase the last confirmed state and valid state survives restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'ronova-'));
  const adapter = new SimulatedPatronite();
  const options = { path: join(directory, 'db.sqlite'), profile: 'creator', tier: 'pro', adapter, now: () => 15 };
  let api = new RoNova(options);
  try {
    api.provisionSession('alice');
    const snapshot = { patronId: 'patron', profile: 'creator', version: 1, renewal: 'enabled', payments: [firstPayment] } as const;
    adapter.setPatronage({ ...snapshot, payments: [firstPayment] });
    await api.link('alice', adapter.issueLink('alice', 'patron'));
    api.close();
    api = new RoNova(options);
    adapter.setPatronage({ ...snapshot, version: 2, profile: 'wrong', payments: [] });
    assert.deepEqual(await api.reconcile(), { checked: 1, failed: 1 });
    assert.equal(api.entitlements('alice').pro, true);
  } finally {
    api.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('structured workspace validates data, restores into a new revision and revokes sessions', async (t) => {
  const { api, adapter, publish, request, other } = await fixture(t);
  publish(1, [firstPayment]);
  await request('/billing/link', 'POST', { code: adapter.issueLink('alice', 'patron') });
  const game = { id: 'my-game', title: 'Puzzle', url: 'https://www.roblox.com/games/123', tags: ['Solo'],
    note: '', collection: 'Weekend' };
  const data = { notes: 'First', games: [game], templates: [{ id: 't1', title: 'Review', body: 'Notes' }] };
  assert.equal((await request('/workspace/sync', 'POST', {
    baseVersion: 0, data: { ...data, games: [{ ...game, url: 'javascript:alert(1)' }] },
  })).status, 400);
  assert.equal((await request('/workspace/sync', 'POST', { baseVersion: 0, data })).status, 200);
  assert.equal((await request('/workspace/sync', 'POST', { baseVersion: 1, notes: 'Second' })).status, 200);
  assert.equal((await request('/workspace/restore', 'POST', { baseVersion: 2, version: 1 }, other)).status, 403);
  assert.equal((await request('/workspace/restore', 'POST', { baseVersion: 1, version: 1 })).status, 409);
  assert.deepEqual((await request('/workspace/restore', 'POST', { baseVersion: 2, version: 1 })).data, {
    version: 3, data,
  });
  assert.deepEqual((await request('/workspace')).data, { version: 3, data });
  const secondSession = api.provisionSession('alice');
  assert.equal((await request('/account/revoke-sessions', 'POST', undefined, secondSession)).status, 204);
  assert.equal((await request('/workspace')).status, 401);
  assert.equal((await request('/workspace', 'GET', undefined, secondSession)).status, 401);
  assert.equal((await request('/me/entitlements', 'GET', undefined, other)).status, 200);
});

test('workspace blocks excess writes and retains only the newest 50 revisions', async (t) => {
  const { api, adapter, publish, request, advance } = await fixture(t);
  publish(1, [{ ...firstPayment, endsAt: 10_000_000 }]);
  await request('/billing/link', 'POST', { code: adapter.issueLink('alice', 'patron') });
  for (let version = 0; version < 52; version++) {
    if (version && version % 12 === 0) {
      assert.throws(() => api.sync('alice', version, { notes: 'too soon' }), { status: 429 });
      advance(15 + version * 60_000);
    }
    api.sync('alice', version, { notes: String(version) });
  }
  assert.equal(api.history('alice').length, 50);
  assert.equal(api.history('alice').at(-1)?.version, 3);
  assert.throws(() => api.restore('alice', 1, 52), { status: 404 });
});

test('workspace credentials only synchronize games and each device can use its own token', async (t) => {
  const { adapter, publish, request, other } = await fixture(t);
  publish(1, [firstPayment]);
  await request('/billing/link', 'POST', { code: adapter.issueLink('alice', 'patron') });
  assert.equal((await request('/account/pair-workspace', 'POST', undefined, other)).status, 403);
  const { data: a } = await request('/account/pair-workspace', 'POST');
  const { data: b } = await request('/account/pair-workspace', 'POST');
  assert.match(a.token, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a.token, b.token);
  assert.equal((await request('/account/export', 'POST', undefined, a.token)).status, 401);
  assert.equal((await request('/sync/library')).status, 401);
  const updates = { notes: 'untouched', templates: [{ id: 'one', title: 'Private template', body: 'Private text' }] };
  await request('/workspace/sync', 'POST', { baseVersion: 0, data: updates });
  assert.deepEqual((await request('/sync/library', 'GET', undefined, a.token)).data, { version: 1, games: [] });
  const games = [{ id: 'puzzle', url: 'https://www.roblox.com/games/123', title: 'Puzzle', tags: [],
    collection: '', note: 'local note' }];
  const payload = { baseVersion: 1, games, notes: 'attempted override', templates: [] };
  assert.deepEqual((await request('/sync/library', 'POST', payload, a.token)).data, { version: 2, games });
  assert.equal((await request('/sync/library', 'POST', payload, b.token)).status, 409);
  assert.deepEqual((await request('/sync/library', 'GET', undefined, b.token)).data, { version: 2, games });
  assert.deepEqual((await request('/workspace')).data.data, { ...updates, games });
  await request('/account/revoke-workspace-sessions', 'POST');
  assert.equal((await request('/sync/library', 'GET', undefined, b.token)).status, 401);
  assert.equal((await request('/workspace')).status, 200);
});
