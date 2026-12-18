import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { withDemoServices } from './web-fixture.mjs';

await withDemoServices(async ({ root, token, code }) => {
  const browser = await chromium.launch({
    executablePath: process.env.RONOVA_CHROMIUM ?? '/usr/bin/chromium',
    headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const exceptions = [];
    page.on('pageerror', (error) => exceptions.push(error));
    await page.goto(root);
    await page.getByRole('heading', { name: 'Your workspace' }).waitFor();
    await page.getByLabel('Demo token').fill(token);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByLabel('Simulated Patronite code').fill(code);
    await page.getByRole('button', { name: 'Link patronage' }).click();
    await page.getByLabel('Private note').fill('<b>first note</b>');
    await page.getByRole('button', { name: 'Save note' }).click();
    await page.getByText('Workspace saved.').waitFor();
    assert.equal(await page.locator('b').count(), 0);

    await page.getByLabel('Private note').fill('Second note');
    await page.getByRole('button', { name: 'Save note' }).click();
    await page.getByText('Revision 2', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Load revisions' }).click();
    await page.getByRole('listitem').filter({ hasText: 'Revision 1' }).getByRole('button', { name: 'Restore' }).click();
    await page.getByText('Revision restored.').waitFor();
    assert.equal(await page.getByLabel('Private note').inputValue(), '<b>first note</b>');

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export account' }).click();
    assert.equal((await download).suggestedFilename(), 'ronova-account.json');
    await page.getByRole('button', { name: 'Sign out all sessions' }).click();
    await page.getByLabel('Demo token').fill(token);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByText('Demo session unavailable.').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.deepEqual(exceptions, []);
    console.log('Chromium passed: sign-in, link, editing, revision restore, account export and session revocation.');
  } finally {
    await browser.close();
  }
});
