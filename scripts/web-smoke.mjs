import assert from 'node:assert/strict';
import { withDemoServices } from './web-fixture.mjs';

await withDemoServices(async ({ root, page, token, code }) => {
  const origin = { Origin: root, 'Content-Type': 'application/json' };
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
});
