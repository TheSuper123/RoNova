import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { hostExtensionPanel } from './extension-panel-host.mjs';
import { mockExtensionStorage } from './extension-storage-mock.mjs';

const host = await hostExtensionPanel();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.RONOVA_CHROMIUM ?? '/usr/bin/chromium' });
  const page = await browser.newPage();
  await mockExtensionStorage(page);
  await page.addInitScript(() => {
    const games = Array.from({ length: 1000 }, (_, i) => ({
      id: String(i + 1), title: 'Fixture game ' + i,
      url: 'https://www.roblox.com/games/' + (i + 1), tags: [], note: 'Manual fixture',
      createdAt: '2026-03-01T10:00:00.000Z',
    }));
    localStorage.setItem('library.v1', JSON.stringify(games));
  });
  const measurements = [];
  for (let index = 0; index < 12; index++) {
    await page.goto(host.url, { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: 'Fixture game 49', exact: true }).waitFor();
    assert.equal(await page.locator('#games > li').count(), 50);
    measurements.push(await page.evaluate(() => performance.now()));
  }
  await page.getByRole('button', { name: 'Load more games' }).click();
  assert.equal(await page.locator('#games > li').count(), 100);
  await page.getByLabel('Search').fill('Fixture game 999');
  assert.equal(await page.locator('#games > li').count(), 1);
  measurements.sort((left, right) => left - right);
  const p95 = measurements[Math.ceil(measurements.length * 0.95) - 1];
  console.log(`Built options panel, 1000 mock entries, 12 navigations: p95 ${p95.toFixed(1)} ms.`);
} finally {
  await browser?.close();
  await host.close();
}
