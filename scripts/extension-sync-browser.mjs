import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { withDemoServices } from './web-fixture.mjs';
import { mockExtensionStorage } from './extension-storage-mock.mjs';

await withDemoServices(async ({ root, token, code }) => {
  const browser = await chromium.launch({ executablePath: process.env.RONOVA_CHROMIUM ?? '/usr/bin/chromium' });
  try {
    const page = await browser.newPage();
    await mockExtensionStorage(page);
    for (const asset of ['/options.html', '/chunks/*', '/assets/*']) {
      await page.route(root + asset, (route) => route.fulfill({
        path: 'apps/extension/.output/chrome-mv3' + new URL(route.request().url()).pathname,
      }));
    }
    const headers = { origin: root };
    assert.equal((await page.request.post(root + '/api/ronova/login', { headers, data: { token } })).status(), 204);
    assert.equal((await page.request.post(root + '/api/ronova/link', { headers, data: { code } })).status(), 200);
    const pair = () => page.request.post(root + '/api/ronova/pair', { headers });
    const first = (await (await pair()).json()).token;
    const second = (await (await pair()).json()).token;
    const otherDevice = { authorization: 'Bearer ' + second };
    const game = { id: 'remote-one', title: 'Cloud game', url: 'https://www.roblox.com/games/456',
      tags: [], note: '', collection: '' };
    await page.goto(root + '/options.html');
    async function add(title, id) {
      await page.getByRole('region', { name: 'Save a game' }).getByLabel('Title', { exact: true }).fill(title);
      await page.getByLabel('Roblox game link').fill(`https://www.roblox.com/games/${id}`);
      await page.getByRole('button', { name: 'Save game', exact: true }).click();
      await page.getByRole('link', { name: title }).waitFor();
    }
    await add('Local game', 123);
    await page.getByRole('link', { name: 'Shield' }).click();
    await page.getByLabel('RoNova sync token').fill(first);
    await page.getByRole('button', { name: 'Enable synchronization' }).click();
    await page.getByText('Library synchronized.').waitFor();
    const snapshot = await (await page.request.get(root + '/api/extension/library', { headers: otherDevice })).json();
    assert.equal(snapshot.games[0].title, 'Local game');

    await page.getByRole('link', { name: 'Library', exact: true }).click();
    await add('Unmerged game', 789);
    const write = await page.request.post(root + '/api/extension/library', { headers: otherDevice,
      data: { baseVersion: snapshot.version, games: [game] } });
    assert.equal(write.status(), 200, await write.text());
    await page.getByRole('link', { name: 'Shield' }).click();
    await page.getByRole('button', { name: 'Sync now' }).click();
    await page.getByText('The cloud and this device both have different changes.', { exact: false }).waitFor();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Keep cloud library' }).click();
    await page.getByText('Library synchronized.').waitFor();
    await page.getByRole('link', { name: 'Library', exact: true }).click();
    await page.getByRole('link', { name: 'Cloud game' }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'Unmerged game' }).count(), 0);

    const blocked = await page.request.post(root + '/api/ronova/revokeSync', { headers });
    assert.equal(blocked.status(), 204);
    assert.equal((await page.request.get(root + '/api/extension/library', { headers: otherDevice })).status(), 401);
    console.log('Built options sync passed with mock extension storage: pair, upload, conflict, download and revoke.');
  } finally { await browser.close(); }
});
