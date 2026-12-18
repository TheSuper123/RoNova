import { randomBytes } from 'node:crypto';

export type Payment = {
  id: string;
  tier: string;
  state: 'pending' | 'paid' | 'refunded';
  startsAt: number;
  endsAt: number;
};

export type Patronage = {
  patronId: string;
  profile: string;
  version: number;
  renewal: 'enabled' | 'cancelled';
  payments: Payment[];
};

// The adapter returns complete, authoritative snapshots for one patron.
// A live implementation must map the verified provider contract to these types.
export interface PatroniteAdapter {
  confirmLink(input: { code: string; accountId: string }): Promise<string | null>;
  readPatronage(patronId: string): Promise<Patronage>;
}

export class SimulatedPatronite implements PatroniteAdapter {
  private links = new Map<string, { accountId: string; patronId: string; expiresAt: number }>();
  private records = new Map<string, Patronage>();

  setPatronage(record: Patronage) {
    this.records.set(record.patronId, structuredClone(record));
  }

  issueLink(accountId: string, patronId: string) {
    const code = randomBytes(32).toString('base64url');
    this.links.set(code, { accountId, patronId, expiresAt: Date.now() + 300_000 });
    return code;
  }

  async confirmLink({ code, accountId }: { code: string; accountId: string }) {
    const link = this.links.get(code);
    if (!link || link.accountId !== accountId) return null;
    this.links.delete(code);
    return link.expiresAt > Date.now() ? link.patronId : null;
  }

  async readPatronage(patronId: string) {
    const record = this.records.get(patronId);
    if (!record) throw new Error('Simulated provider data unavailable');
    return structuredClone(record);
  }
}
