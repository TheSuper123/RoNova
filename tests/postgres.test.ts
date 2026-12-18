import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import type { Pool } from 'pg';
import { PostgresRoNova } from '../apps/api/postgres.ts';
import { SimulatedPatronite } from '../apps/api/patronite.ts';

test('PostgreSQL migrations, RLS, sessions and workspace lifecycle work as the runtime role', async () => {
  const local = new PGlite();
  try {
    for (const migration of ['001_workspace.sql', '002_runtime_role.sql', '003_revision_limits.sql', '004_identity_exchanges.sql', '005_workspace_sessions.sql']) {
      const file = new URL('../apps/api/migrations/' + migration, import.meta.url);
      await local.exec(await readFile(file, 'utf8'));
    }
    await local.exec('SET ROLE ronova_runtime');

    // PGlite runs PostgreSQL in-process. Map its result shape to the pg pool used by the API.
    async function query(text: string, values?: unknown[]) {
      const result = await local.query(text, values);
      return { rows: result.rows, rowCount: result.affectedRows ?? result.rows.length };
    }
    const driver = { query, connect: async () => ({ query, release() {} }) };
    const database = driver as unknown as Pick<Pool, 'query' | 'connect'>;
    const adapter = new SimulatedPatronite();
    const service = new PostgresRoNova({ database, adapter, profile: 'creator', tier: 'pro' });
    const bearer = 'Bearer ' + await service.provisionSession('alice');
    await service.provisionSession('bob');
    assert.equal(await service.authenticate(bearer), 'alice');
    const exchange = { nonce: 'a'.repeat(24), expires: Date.now() + 15_000 };
    const newSession = 'Bearer ' + await service.provisionSession('alice', exchange);
    await assert.rejects(service.provisionSession('alice', exchange), { status: 401 });
    await service.revokeSession(newSession);
    await assert.rejects(service.authenticate(newSession), { status: 401 });
    assert.equal(await service.authenticate(bearer), 'alice');
    const payment = { id: 'one', tier: 'pro', state: 'paid' as const,
      startsAt: Date.now() - 10_000, endsAt: Date.now() + 60_000 };
    adapter.setPatronage({ patronId: 'patron', profile: 'creator', version: 1, renewal: 'enabled', payments: [payment] });
    assert.equal((await service.link('alice', adapter.issueLink('alice', 'patron'))).pro, true);
    await assert.rejects(service.link('bob', adapter.issueLink('bob', 'patron')), { status: 409 });
    await service.sync('alice', 0, { notes: 'private' });
    await assert.rejects(service.sync('alice', 0, { notes: 'stale' }), { status: 409 });
    const workspaceToken = 'Bearer ' + await service.provisionWorkspaceSession('alice');
    await assert.rejects(service.authenticate(workspaceToken), { status: 401 });
    assert.equal(await service.authenticate(workspaceToken, 'workspace'), 'alice');
    await service.syncLibrary('alice', 1, []);
    assert.deepEqual((await service.currentWorkspace('alice')).data, { notes: 'private', games: [] });
    await service.revokeWorkspaceSessions('alice');
    await assert.rejects(service.authenticate(workspaceToken, 'workspace'), { status: 401 });
    assert.equal((await service.currentWorkspace('alice')).data.notes, 'private');
    assert.deepEqual((await service.export('bob')).revisions, []);
    assert.deepEqual((await local.query('SELECT * FROM ronova.revisions')).rows, []);

    // A buggy query without a WHERE clause still cannot return Alice's data as Bob.
    await local.exec("BEGIN; SELECT set_config('ronova.account_id', 'bob', true)");
    assert.deepEqual((await local.query('SELECT * FROM ronova.revisions')).rows, []);
    await assert.rejects(local.query(
      "INSERT INTO ronova.revisions(account_id, version, data) VALUES ('alice', 2, '{\"notes\": \"wrong owner\"}')",
    ), /row-level security/);
    await local.exec('ROLLBACK');

    adapter.setPatronage({ patronId: 'patron', profile: 'creator', version: 2, renewal: 'cancelled',
      payments: [{ ...payment, state: 'refunded' }] });
    assert.deepEqual(await service.reconcile(), { checked: 1, failed: 0 });
    await assert.rejects(service.currentWorkspace('alice'), { status: 403 });
    assert.equal((await service.export('alice')).revisions.length, 2);
    await service.delete('alice');
    await assert.rejects(service.authenticate(bearer), { status: 401 });
  } finally {
    await local.close();
  }
});
