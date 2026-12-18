import 'server-only';

export const apiOrigin = 'http://127.0.0.1:3000';
export const demoSession = 'ronova_demo_session';
export const secureSession = '__Host-ronova_session';

export function webMode() {
  const base = process.env.RONOVA_WEB_ORIGIN;
  if (base) {
    const target = new URL(base);
    if (target.origin !== base || target.protocol !== 'https:' || target.username || target.password) {
      throw new Error('RONOVA_WEB_ORIGIN must be an HTTPS origin.');
    }
    return { origin: target.origin, cookie: secureSession, secure: true };
  }
  if (process.env.RONOVA_WEB_DEMO === '1') {
    return { origin: 'http://localhost:3001', cookie: demoSession, secure: false };
  }
  return null;
}
