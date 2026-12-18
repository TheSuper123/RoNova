import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import readline from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';

const web = spawn(process.execPath, [
  'node_modules/next/dist/bin/next', 'start', 'apps/web', '-H', '127.0.0.1', '-p', '3001',
], { stdio: 'inherit', env: { ...process.env, RONOVA_WEB_DEMO: '1', NEXT_TELEMETRY_DISABLED: '1' } });
const api = spawn(process.execPath, ['apps/api/demo.ts'], { stdio: ['ignore', 'pipe', 'inherit'] });
const timeout = setTimeout(() => { api.kill(); web.kill(); }, 15_000);
const root = 'http://localhost:3001';
const origin = { Origin: root, 'Content-Type': 'application/json' };

try {
  let token, code;
  for await (const line of readline.createInterface({ input: api.stdout })) {
    if (line.startsWith('Temporary demo token:')) token = line.split(': ')[1];
    if (line.startsWith('One-time demo link code:')) code = line.split(': ')[1];
    if (token && code) break;
  }
  assert.ok(token && code);
  let page;
  for (let attempt = 0; attempt < 30 && !page; attempt++) {
    page = await fetch(root).catch(() => undefined);
    if (!page) await delay(100);
  }
  assert.equal(page?.status, 200);
  assert.match(await page.text(), /Your workspace/);
  const post = (operation, body, headers = origin) => fetch(root + '/api/ronova/' + operation, {
    method: 'POST', headers, body: JSON.stringify(body),
  });
  const denied = await post('login', { token }, { ...origin, Origin: 'https://other.invalid' });
  assert.equal(denied.status, 403);
  const login = await post('login', { token });
  assert.equal(login.status, 204, await login.text());
  const setCookie = login.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  const signedIn = { ...origin, Cookie: setCookie.split(';')[0] };
  const linked = await post('link', { code }, signedIn);
  assert.equal(linked.status, 200);
  assert.equal((await linked.json()).pro, true);
  const save = await post('sync', { baseVersion: 0, data: { notes: 'Web smoke' } }, signedIn);
  assert.equal(save.status, 200);
  assert.deepEqual(await save.json(), { version: 1, data: { notes: 'Web smoke' } });
  assert.equal((await post('sync', { baseVersion: 0, notes: 'Stale' }, signedIn)).status, 409);
  assert.equal((await post('revoke', {}, signedIn)).status, 204);
  assert.equal((await fetch(root + '/api/ronova/entitlements', { headers: signedIn })).status, 401);
  console.log('Web smoke passed: page, origin check, cookie, Pro activation, sync, conflict and revocation.');
} finally {
  clearTimeout(timeout);
  await Promise.all([api, web].map(async (child) => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    child.kill('SIGTERM');
    await once(child, 'exit');
  }));
}
