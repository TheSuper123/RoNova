import type { Patronage } from './patronite.ts';

export function validatePatronage(snapshot: Patronage, patronId: string, profile: string): Patronage {
  if (snapshot.patronId !== patronId || snapshot.profile !== profile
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
  return {
    patronId: snapshot.patronId, profile: snapshot.profile, version: snapshot.version,
    renewal: snapshot.renewal,
    payments: snapshot.payments.map(({ id, tier, state, startsAt, endsAt }) => ({ id, tier, state, startsAt, endsAt })),
  };
}

export function getEntitlements(snapshot: Patronage | undefined, tier: string, now: number) {
  if (!snapshot) return { linked: false, pro: false, validUntil: null, renewal: null };
  const active = snapshot.payments.filter((payment) =>
    payment.state === 'paid' && payment.tier === tier
    && payment.startsAt <= now && now < payment.endsAt);
  const validUntil = active.reduce((latest, payment) => Math.max(latest, payment.endsAt), 0);
  return { linked: true, pro: active.length > 0, validUntil: validUntil || null, renewal: snapshot.renewal };
}
