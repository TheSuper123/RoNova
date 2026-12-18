import { createHash, randomBytes } from 'node:crypto';
import { workspaceLimits } from './limits.ts';
import { getEntitlements, validatePatronage } from './subscriptions.ts';
import { DatabaseSync } from 'node:sqlite';
import type { Workspace } from '../../packages/shared/workspace.ts';
import type { Patronage, PatroniteAdapter } from './patronite.ts';

export class RequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export class RoNova {
  private db: DatabaseSync;
  private adapter: PatroniteAdapter;
  private profile: string;
  private tier: string;
  private now: () => number;

  constructor(options: {
    path: string; adapter: PatroniteAdapter; profile: string; tier: string; now?: () => number;
  }) {
    this.adapter = options.adapter;
    this.profile = options.profile;
    this.tier = options.tier;
    this.now = options.now ?? Date.now;
    this.db = new DatabaseSync(options.path);
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS sessions (
        digest TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS patronages (
        account_id TEXT PRIMARY KEY REFERENCES accounts ON DELETE CASCADE,
        patron_id TEXT NOT NULL UNIQUE, version INTEGER NOT NULL, snapshot TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS revisions (
        account_id TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
        version INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (account_id, version)
      );
    `);
    const columns = this.db.prepare('PRAGMA table_info(revisions)').all();
    if (!columns.some(({ name }) => name === 'created_at')) {
      this.db.exec('ALTER TABLE revisions ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0');
    }
    this.db.exec('CREATE INDEX IF NOT EXISTS revisions_account_time ON revisions(account_id, created_at)');
    const sessionColumns = this.db.prepare('PRAGMA table_info(sessions)').all();
    if (!sessionColumns.some(({ name }) => name === 'scope')) {
      this.db.exec("ALTER TABLE sessions ADD COLUMN scope TEXT NOT NULL DEFAULT 'account' CHECK (scope IN ('account', 'workspace'))");
    }
  }

  // Local demo and tests provision sessions directly. No public token issuer exists.
  provisionSession(accountId: string) {
    const token = randomBytes(32).toString('base64url');
    this.db.prepare('INSERT OR IGNORE INTO accounts VALUES (?)').run(accountId);
    this.db.prepare('INSERT INTO sessions(digest, account_id, expires_at) VALUES (?, ?, ?)').run(
      digest(token), accountId, this.now() + 3_600_000,
    );
    return token;
  }

  authenticate(header: string | undefined, scope: 'account' | 'workspace' = 'account') {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(header ?? '');
    const session = match && this.db.prepare(
      'SELECT account_id FROM sessions WHERE digest = ? AND expires_at > ? AND scope = ?',
    ).get(digest(match[1]), this.now(), scope);
    if (!session) throw new RequestError(401, 'Authentication required');
    return String(session.account_id);
  }

  private async readPatronage(patronId: string) {
    const snapshot = await this.adapter.readPatronage(patronId);
    return validatePatronage(snapshot, patronId, this.profile);
  }

  provisionWorkspaceSession(accountId: string) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.requirePro(accountId);
      const live = this.db.prepare(`SELECT count(*) AS count FROM sessions
        WHERE account_id = ? AND scope = 'workspace' AND expires_at > ?`).get(accountId, this.now());
      if (Number(live?.count ?? 0) >= 5) throw new RequestError(409, 'Workspace connection limit reached');
      const token = randomBytes(32).toString('base64url');
      this.db.prepare("INSERT INTO sessions(digest, account_id, expires_at, scope) VALUES (?, ?, ?, 'workspace')")
        .run(digest(token), accountId, this.now() + 30 * 86_400_000);
      this.db.exec('COMMIT');
      return token;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  checkReadiness() {
    this.db.prepare('SELECT id FROM accounts LIMIT 0').get();
  }

  async link(accountId: string, code: string) {
    const patronId = await this.adapter.confirmLink({ code, accountId });
    if (!patronId) throw new RequestError(400, 'Invalid or expired link');
    const snapshot = await this.readPatronage(patronId);
    const inserted = this.db.prepare(`
      INSERT INTO patronages
      SELECT id, ?, ?, ? FROM accounts WHERE id = ?
      ON CONFLICT DO NOTHING
    `).run(patronId, snapshot.version, JSON.stringify(snapshot), accountId);
    if (!inserted.changes) {
      const existing = this.db.prepare('SELECT patron_id FROM patronages WHERE account_id = ?')
        .get(accountId);
      if (existing?.patron_id !== patronId) throw new RequestError(409, 'Link unavailable');
      this.update(accountId, snapshot);
    }
    return this.entitlements(accountId);
  }

  private update(accountId: string, snapshot: Patronage) {
    this.db.prepare(`
      UPDATE patronages SET version = ?, snapshot = ?
      WHERE account_id = ? AND patron_id = ? AND version < ?
    `).run(snapshot.version, JSON.stringify(snapshot), accountId, snapshot.patronId, snapshot.version);
  }

  async reconcile() {
    const links = this.db.prepare('SELECT account_id, patron_id FROM patronages').all();
    let failed = 0;
    for (const link of links) {
      try {
        this.update(String(link.account_id), await this.readPatronage(String(link.patron_id)));
      } catch {
        failed++;
      }
    }
    return { checked: links.length, failed };
  }

  entitlements(accountId: string) {
    const row = this.db.prepare('SELECT snapshot FROM patronages WHERE account_id = ?').get(accountId);
    return getEntitlements(row ? JSON.parse(String(row.snapshot)) as Patronage : undefined, this.tier, this.now());
  }

  private requirePro(accountId: string) {
    if (!this.entitlements(accountId).pro) throw new RequestError(403, 'Pro access required');
  }

  private revisions(accountId: string) {
    return this.db.prepare('SELECT version, data FROM revisions WHERE account_id = ? ORDER BY version DESC')
      .all(accountId).map((row) => ({ version: Number(row.version), data: JSON.parse(String(row.data)) }));
  }

  history(accountId: string) {
    this.requirePro(accountId);
    return this.revisions(accountId);
  }

  currentWorkspace(accountId: string) {
    this.requirePro(accountId);
    const row = this.db.prepare('SELECT version, data FROM revisions WHERE account_id = ? ORDER BY version DESC LIMIT 1')
      .get(accountId);
    return row ? { version: Number(row.version), data: JSON.parse(String(row.data)) }
      : { version: 0, data: { notes: '' } };
  }

  restore(accountId: string, version: number, baseVersion: number) {
    this.requirePro(accountId);
    const row = this.db.prepare('SELECT data FROM revisions WHERE account_id = ? AND version = ?')
      .get(accountId, version);
    if (!row) throw new RequestError(404, 'Revision not found');
    return this.sync(accountId, baseVersion, JSON.parse(String(row.data)));
  }

  revokeSession(header: string | undefined) {
    const accountId = this.authenticate(header);
    this.db.prepare('DELETE FROM sessions WHERE account_id = ? AND digest = ?')
      .run(accountId, digest(header!.slice('Bearer '.length)));
  }

  revokeWorkspaceSessions(accountId: string) {
    this.db.prepare("DELETE FROM sessions WHERE account_id = ? AND scope = 'workspace'").run(accountId);
  }

  revokeSessions(accountId: string) {
    this.db.prepare('DELETE FROM sessions WHERE account_id = ?').run(accountId);
  }

  syncLibrary(accountId: string, baseVersion: number, games: NonNullable<Workspace['games']>) {
    return this.sync(accountId, baseVersion, { notes: '', games }, true);
  }

  sync(accountId: string, baseVersion: number, data: Workspace, libraryOnly = false) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.requirePro(accountId);
      const current = this.db.prepare('SELECT max(version) AS version FROM revisions WHERE account_id = ?')
        .get(accountId);
      if (Number(current?.version ?? 0) !== baseVersion) throw new RequestError(409, 'Workspace is out of date');
      const now = this.now();
      const writes = this.db.prepare('SELECT count(*) AS count FROM revisions WHERE account_id = ? AND created_at > 0 AND created_at > ?')
        .get(accountId, now - workspaceLimits.windowMs);
      if (Number(writes?.count ?? 0) >= workspaceLimits.writesInWindow) throw new RequestError(429, 'Workspace write limit reached');
      if (libraryOnly) {
        const previous = this.db.prepare('SELECT data FROM revisions WHERE account_id = ? AND version = ?')
          .get(accountId, baseVersion);
        const workspace: Workspace = previous ? JSON.parse(String(previous.data)) : { notes: '' };
        data = { ...workspace, games: data.games ?? [] };
      }
      const version = baseVersion + 1;
      this.db.prepare('INSERT INTO revisions(account_id, version, data, created_at) VALUES (?, ?, ?, ?)')
        .run(accountId, version, JSON.stringify(data), now);
      this.db.prepare('DELETE FROM revisions WHERE account_id = ? AND version <= ?')
        .run(accountId, version - workspaceLimits.maximumRevisions);
      this.db.exec('COMMIT');
      return { version: baseVersion + 1, data };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  export(accountId: string) {
    return { entitlements: this.entitlements(accountId), revisions: this.revisions(accountId) };
  }

  delete(accountId: string) {
    this.db.prepare('DELETE FROM accounts WHERE id = ?').run(accountId);
  }

  close() {
    this.db.close();
  }
}
