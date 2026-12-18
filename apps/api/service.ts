import { createHash, randomBytes } from 'node:crypto';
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
  }

  // Local demo and tests provision sessions directly. No public token issuer exists.
  provisionSession(accountId: string) {
    const token = randomBytes(32).toString('base64url');
    this.db.prepare('INSERT OR IGNORE INTO accounts VALUES (?)').run(accountId);
    this.db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(
      digest(token), accountId, this.now() + 3_600_000,
    );
    return token;
  }

  authenticate(header: string | undefined) {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(header ?? '');
    const session = match && this.db.prepare(
      'SELECT account_id FROM sessions WHERE digest = ? AND expires_at > ?',
    ).get(digest(match[1]), this.now());
    if (!session) throw new RequestError(401, 'Authentication required');
    return String(session.account_id);
  }

  private async readPatronage(patronId: string) {
    const snapshot = await this.adapter.readPatronage(patronId);
    if (snapshot.patronId !== patronId || snapshot.profile !== this.profile
      || !Number.isSafeInteger(snapshot.version) || snapshot.version < 0
      || !['enabled', 'cancelled'].includes(snapshot.renewal) || !Array.isArray(snapshot.payments)) {
      throw new Error('Invalid patronage snapshot');
    }
    const ids = new Set<string>();
    for (const payment of snapshot.payments) {
      if (typeof payment.id !== 'string' || !payment.id || ids.has(payment.id)
        || typeof payment.tier !== 'string' || !payment.tier
        || !['pending', 'paid', 'refunded'].includes(payment.state)
        || !Number.isSafeInteger(payment.startsAt) || !Number.isSafeInteger(payment.endsAt)
        || payment.startsAt < 0 || payment.startsAt >= payment.endsAt) {
        throw new Error('Invalid payment snapshot');
      }
      ids.add(payment.id);
    }
    return snapshot;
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
    if (!row) return { linked: false, pro: false, validUntil: null, renewal: null };
    const snapshot = JSON.parse(String(row.snapshot)) as Patronage;
    const now = this.now();
    const active = snapshot.payments.filter((payment) =>
      payment.state === 'paid' && payment.tier === this.tier
      && payment.startsAt <= now && now < payment.endsAt);
    const validUntil = active.reduce((latest, payment) => Math.max(latest, payment.endsAt), 0);
    return { linked: true, pro: active.length > 0, validUntil: validUntil || null, renewal: snapshot.renewal };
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

  revokeSessions(accountId: string) {
    this.db.prepare('DELETE FROM sessions WHERE account_id = ?').run(accountId);
  }

  sync(accountId: string, baseVersion: number, data: Workspace) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.requirePro(accountId);
      const current = this.db.prepare('SELECT max(version) AS version FROM revisions WHERE account_id = ?')
        .get(accountId);
      if (Number(current?.version ?? 0) !== baseVersion) throw new RequestError(409, 'Workspace is out of date');
      this.db.prepare('INSERT INTO revisions VALUES (?, ?, ?)').run(accountId, baseVersion + 1, JSON.stringify(data));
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
