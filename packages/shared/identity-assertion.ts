import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const identityLifetime = 20_000;

export function decodeExchangeSecret(encoded: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(encoded)) throw new Error('Invalid internal exchange secret');
  const key = Buffer.from(encoded, 'base64url');
  if (key.length !== 32 || key.toString('base64url') !== encoded) throw new Error('Invalid internal exchange secret');
  return key;
}

function signature(raw: string, key: Buffer) {
  return createHmac('sha256', key).update('ronova:identity:v1.').update(raw).digest();
}

export function signIdentity(issuer: string, subject: string, key: Buffer, now = Date.now()) {
  const account = 'oidc-' + createHash('sha256').update(JSON.stringify([issuer, subject])).digest('hex');
  const nonce = randomBytes(18).toString('base64url');
  const raw = Buffer.from(JSON.stringify({ account, nonce, expires: now + identityLifetime })).toString('base64url');
  return raw + '.' + signature(raw, key).toString('base64url');
}

export function verifyIdentity(assertion: string, key: Buffer, now = Date.now()) {
  const match = /^([A-Za-z0-9_-]{1,512})\.([A-Za-z0-9_-]{43})$/.exec(assertion);
  if (!match) return null;
  const supplied = Buffer.from(match[2], 'base64url');
  const expected = signature(match[1], key);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  try {
    const { account, nonce, expires } = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8'));
    if (typeof account !== 'string' || !/^oidc-[a-f0-9]{64}$/.test(account)
        || typeof nonce !== 'string' || !/^[A-Za-z0-9_-]{24}$/.test(nonce)
        || !Number.isSafeInteger(expires) || expires <= now || expires > now + identityLifetime) return null;
    return { account, nonce, expires };
  } catch { return null; }
}
