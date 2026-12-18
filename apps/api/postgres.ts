import { createHash, randomBytes } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { Workspace } from '../../packages/shared/workspace.ts';
import { workspaceLimits } from './limits.ts';
import { RequestError } from './service.ts';
import type { Patronage, PatroniteAdapter } from './patronite.ts';
import { getEntitlements, validatePatronage } from './subscriptions.ts';

type Client = Pick<PoolClient, 'query'>;
type Database = Pick<Pool, 'query' | 'connect'>;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export class PostgresRoNova {
  private database: Database;
  private adapter: PatroniteAdapter;
  private profile: string;
  private tier: string;

  constructor(options: { database: Database; adapter: PatroniteAdapter; profile: string; tier: string }) {
    this.database = options.database;
    this.adapter = options.adapter;
    this.profile = options.profile;
    this.tier = options.tier;
  }

  async authenticate(header: string | undefined, scope: 'account' | 'workspace' = 'account') {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(header ?? '');
    if (!match) throw new RequestError(401, 'Authentication required');
    const { rows } = await this.database.query<{ id: string | null }>(
      scope === 'workspace' ? 'SELECT ronova.authenticate_workspace_session($1) AS id'
        : 'SELECT ronova.authenticate_session($1) AS id', [digest(match[1])],
    );
    if (!rows[0]?.id) throw new RequestError(401, 'Authentication required');
    return rows[0].id;
  }

  async provisionSession(account: string, exchange?: { nonce: string; expires: number }) {
    const token = randomBytes(32).toString('base64url');
    await this.asAccount(account, async (db) => {
      if (exchange) {
        const { rows } = await db.query<{ claimed: boolean }>(
          'SELECT ronova.claim_identity_exchange($1, $2) AS claimed',
          [exchange.nonce, new Date(exchange.expires)],
        );
        if (!rows[0]?.claimed) throw new RequestError(401, 'Invalid or expired identity exchange');
      }
      await db.query('INSERT INTO ronova.accounts(id) VALUES ($1) ON CONFLICT DO NOTHING', [account]);
      await db.query(`INSERT INTO ronova.sessions(digest, account_id, expires_at)
        VALUES ($1, $2, statement_timestamp() + interval '1 hour')`, [digest(token), account]);
    });
    return token;
  }

  async revokeSession(header: string | undefined) {
    const account = await this.authenticate(header);
    const token = header!.slice('Bearer '.length);
    await this.asAccount(account, async (db) => {
      await db.query('DELETE FROM ronova.sessions WHERE account_id = $1 AND digest = $2', [account, digest(token)]);
    });
  }

  provisionWorkspaceSession(account: string) {
    return this.asAccount(account, async (db) => {
      await db.query('SELECT id FROM ronova.accounts WHERE id = $1 FOR UPDATE', [account]);
      await this.requirePro(db, account);
      const { rows } = await db.query<{ count: string }>(`SELECT count(*) AS count FROM ronova.sessions
        WHERE account_id = $1 AND scope = 'workspace' AND expires_at > statement_timestamp()`, [account]);
      if (Number(rows[0]?.count ?? 0) >= 5) throw new RequestError(409, 'Workspace connection limit reached');
      const token = randomBytes(32).toString('base64url');
      await db.query(`INSERT INTO ronova.sessions(digest, account_id, expires_at, scope)
        VALUES ($1, $2, statement_timestamp() + interval '30 days', 'workspace')`, [digest(token), account]);
      return token;
    });
  }

  private async asAccount<T>(id: string, operation: (client: Client) => Promise<T>) {
    const client = await this.database.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('ronova.account_id', $1, true)", [id]);
      const result = await operation(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private async readPatronage(patronId: string) {
    return validatePatronage(await this.adapter.readPatronage(patronId), patronId, this.profile);
  }

  async checkReadiness() {
    await this.database.query('SELECT id FROM ronova.accounts LIMIT 0');
  }

  async link(account: string, code: string) {
    const patronId = await this.adapter.confirmLink({ code, accountId: account });
    if (!patronId) throw new RequestError(400, 'Invalid or expired link');
    const snapshot = await this.readPatronage(patronId);
    return this.asAccount(account, async (db) => {
      const result = await db.query(`INSERT INTO ronova.patronages(account_id, patron_id, version, snapshot)
        SELECT id, $2, $3, $4 FROM ronova.accounts WHERE id = $1 ON CONFLICT DO NOTHING`,
        [account, patronId, snapshot.version, snapshot]);
      if (!result.rowCount) {
        const { rows } = await db.query('SELECT patron_id FROM ronova.patronages WHERE account_id = $1', [account]);
        if (rows[0]?.patron_id !== patronId) throw new RequestError(409, 'Link unavailable');
        await this.update(db, account, snapshot);
      }
      return this.readEntitlements(db, account);
    });
  }

  private async update(db: Client, account: string, snapshot: Patronage) {
    await db.query(`UPDATE ronova.patronages SET version = $3, snapshot = $4
      WHERE account_id = $1 AND patron_id = $2 AND version < $3`,
      [account, snapshot.patronId, snapshot.version, snapshot]);
  }

  async reconcile() {
    const { rows } = await this.database.query<{ account_id: string; patron_id: string }>(
      'SELECT * FROM ronova.patronage_links()',
    );
    let failed = 0;
    for (const row of rows) {
      try {
        const snapshot = await this.readPatronage(row.patron_id);
        await this.asAccount(row.account_id, (db) => this.update(db, row.account_id, snapshot));
      } catch {
        failed++;
      }
    }
    return { checked: rows.length, failed };
  }

  private async readEntitlements(db: Client, account: string) {
    const { rows } = await db.query<{ snapshot: Patronage }>(
      'SELECT snapshot FROM ronova.patronages WHERE account_id = $1', [account],
    );
    return getEntitlements(rows[0]?.snapshot, this.tier, Date.now());
  }

  entitlements(account: string) {
    return this.asAccount(account, (db) => this.readEntitlements(db, account));
  }

  private async requirePro(db: Client, account: string) {
    if (!(await this.readEntitlements(db, account)).pro) throw new RequestError(403, 'Pro access required');
  }

  private async revisions(db: Client, account: string) {
    const { rows } = await db.query<{ version: string; data: Workspace }>(`
      SELECT version, data FROM ronova.revisions WHERE account_id = $1 ORDER BY version DESC`, [account]);
    return rows.map(({ version, data }) => ({ version: Number(version), data }));
  }

  history(account: string) {
    return this.asAccount(account, async (db) => {
      await this.requirePro(db, account);
      return this.revisions(db, account);
    });
  }

  currentWorkspace(account: string) {
    return this.asAccount(account, async (db) => {
      await this.requirePro(db, account);
      const { rows } = await db.query<{ version: string; data: Workspace }>(`
        SELECT version, data FROM ronova.revisions WHERE account_id = $1 ORDER BY version DESC LIMIT 1`, [account]);
      const entry = rows[0];
      return entry ? { version: Number(entry.version), data: entry.data } : { version: 0, data: { notes: '' } };
    });
  }

  private async save(db: Client, account: string, baseVersion: number, data: Workspace, libraryOnly = false) {
    // All writes for a workspace take the same row lock before rechecking the version.
    await db.query('SELECT id FROM ronova.accounts WHERE id = $1 FOR UPDATE', [account]);
    await this.requirePro(db, account);
    const { rows } = await db.query<{ version: string | null }>(
      'SELECT max(version) AS version FROM ronova.revisions WHERE account_id = $1', [account],
    );
    if (Number(rows[0]?.version ?? 0) !== baseVersion) throw new RequestError(409, 'Workspace is out of date');
    if (libraryOnly) {
      const current = await db.query<{ data: Workspace }>(
        'SELECT data FROM ronova.revisions WHERE account_id = $1 AND version = $2', [account, baseVersion],
      );
      data = { ...(current.rows[0]?.data ?? { notes: '' }), games: data.games ?? [] };
    }
    const version = baseVersion + 1;
    const counts = await db.query<{ count: string }>(`SELECT count(*) AS count FROM ronova.revisions
      WHERE account_id = $1 AND created_at > statement_timestamp() - $2 * interval '1 millisecond'`,
      [account, workspaceLimits.windowMs]);
    if (Number(counts.rows[0]?.count ?? 0) >= workspaceLimits.writesInWindow) {
      throw new RequestError(429, 'Workspace write limit reached');
    }
    await db.query('INSERT INTO ronova.revisions(account_id, version, data) VALUES ($1, $2, $3)', [account, version, data]);
    await db.query('DELETE FROM ronova.revisions WHERE account_id = $1 AND version <= $2',
      [account, version - workspaceLimits.maximumRevisions]);
    return { version, data };
  }

  sync(account: string, baseVersion: number, data: Workspace) {
    return this.asAccount(account, (db) => this.save(db, account, baseVersion, data));
  }

  syncLibrary(account: string, baseVersion: number, games: NonNullable<Workspace['games']>) {
    return this.asAccount(account, (db) => this.save(db, account, baseVersion, { notes: '', games }, true));
  }

  restore(account: string, version: number, baseVersion: number) {
    return this.asAccount(account, async (db) => {
      await this.requirePro(db, account);
      const { rows } = await db.query<{ data: Workspace }>(
        'SELECT data FROM ronova.revisions WHERE account_id = $1 AND version = $2', [account, version],
      );
      if (!rows[0]) throw new RequestError(404, 'Revision not found');
      return this.save(db, account, baseVersion, rows[0].data);
    });
  }

  export(account: string) {
    return this.asAccount(account, async (db) => ({
      entitlements: await this.readEntitlements(db, account), revisions: await this.revisions(db, account),
    }));
  }

  async revokeWorkspaceSessions(account: string) {
    await this.asAccount(account, async (db) => {
      await db.query("DELETE FROM ronova.sessions WHERE account_id = $1 AND scope = 'workspace'", [account]);
    });
  }

  async revokeSessions(account: string) {
    await this.asAccount(account, async (db) => {
      await db.query('DELETE FROM ronova.sessions WHERE account_id = $1', [account]);
    });
  }

  async delete(account: string) {
    await this.asAccount(account, async (db) => {
      await db.query('DELETE FROM ronova.accounts WHERE id = $1', [account]);
    });
  }
}
