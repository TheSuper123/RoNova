import assert from 'node:assert/strict';
import { activateAccessibility, checkAccessibility } from './browser-accessibility.mjs';
import { chromium } from 'playwright-core';
import { withDemoServices } from './web-fixture.mjs';

await withDemoServices(async ({ root, token, code }) => {
  const browser = await chromium.launch({
    executablePath: process.env.RONOVA_CHROMIUM ?? '/usr/bin/chromium',
    headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await activateAccessibility(page);
    const exceptions = [];
    page.on('pageerror', (error) => exceptions.push(error));
    await page.goto(root);
    await page.getByRole('heading', { name: 'Your workspace' }).waitFor();
    await checkAccessibility(page, 'web sign-in');
    await page.getByLabel('Demo token').fill(token);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByLabel('Simulated Patronite code').fill(code);
    await page.getByRole('button', { name: 'Link patronage' }).click();
    await page.getByLabel('Private note').waitFor();
    await checkAccessibility(page, 'web Pro workspace');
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

    await page.getByLabel('Import library backup').setInputFiles({
      name: 'ronova-library.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ version: 1, games: [{ id: 'one', title: 'Puzzle Game',
        url: 'https://www.roblox.com/games/123', tags: ['solo'], note: '', createdAt: '2026-03-01T12:00:00Z' },
        { id: 'two', title: 'Arcade Game', url: 'https://www.roblox.com/games/456', tags: [], note: '',
          createdAt: '2026-03-01T12:00:00Z' }] })),
    });
    await page.getByText('Library saved to workspace.').waitFor();
    await page.getByRole('link', { name: 'Puzzle Game' }).waitFor();
    const libraryDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export library backup' }).click();
    assert.equal((await libraryDownload).suggestedFilename(), 'ronova-library.json');
    await page.getByRole('checkbox', { name: 'Puzzle Game' }).check();
    await page.getByRole('checkbox', { name: 'Arcade Game' }).check();
    await page.getByLabel('Comparison name').fill('Weekend shortlist');
    await page.getByRole('button', { name: 'Save comparison' }).click();
    await page.getByText('Weekend shortlist').waitFor();
    await page.getByLabel('Matching tag').fill('solo');
    await page.getByLabel('Target collection').fill('Quiet games');
    await page.getByRole('button', { name: 'Save collection rule' }).click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Apply rule (1)' }).click();
    await page.getByRole('listitem').filter({ hasText: 'Puzzle Game' }).getByText('Quiet games', { exact: false }).waitFor();
    await page.getByLabel('Filter by collection').fill('Quiet games');
    await page.getByLabel('Filter preset name').fill('Quiet picks');
    await page.getByRole('button', { name: 'Save filter preset' }).click();
    await page.getByText('Library filter presets saved.').waitFor();
    await page.getByLabel('Filter by collection').fill('');
    await page.getByRole('link', { name: 'Arcade Game' }).waitFor();
    await page.getByRole('button', { name: 'Load preset' }).click();
    await page.getByRole('link', { name: 'Arcade Game' }).waitFor({ state: 'hidden' });
    await page.getByLabel('Template title').fill('Review checklist');
    await page.getByLabel('Template text').fill('Write review notes');
    await page.getByRole('button', { name: 'Save template' }).click();
    await page.getByText('Templates saved to workspace.').waitFor();
    await page.getByRole('button', { name: 'Use in note' }).click();
    assert.match(await page.getByLabel('Private note').inputValue(), /Write review notes/);
    await page.getByLabel('Profile name').fill('Evening mode');
    await page.getByLabel('Profile theme').selectOption('dark');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await page.getByText('Appearance profiles saved.').waitFor();
    const profileDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export profile' }).click();
    assert.equal((await profileDownload).suggestedFilename(), 'ronova-appearance.json');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export account' }).click();
    assert.equal((await download).suggestedFilename(), 'ronova-account.json');
    await page.getByRole('button', { name: 'Sign out all sessions' }).click();
    await page.getByLabel('Demo token').fill(token);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByText('Demo session unavailable.').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.goto(root + '/about');
    await page.getByRole('heading', { name: 'Find something worth playing.' }).waitFor();
    await page.getByRole('checkbox', { name: 'Atlas Workshop' }).uncheck();
    await page.getByText('Choose at least two games.').waitFor();
    await page.getByRole('checkbox', { name: 'Pixel Pier' }).check();
    assert.equal(await page.getByRole('columnheader', { name: 'Pixel Pier' }).count(), 1);
    await page.getByRole('link', { name: 'Privacy' }).click();
    await page.getByRole('heading', { name: 'Data and privacy' }).waitFor();
    await checkAccessibility(page, 'privacy page');
    assert.deepEqual(exceptions, []);
    console.log('Chromium passed: sign-in, link, editing, revision restore, account export and session revocation.');
  } finally {
    await browser.close();
  }
});
