import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { activateAccessibility, checkAccessibility } from './browser-accessibility.mjs';
import { chromium } from 'playwright-core';
import { mockExtensionStorage } from './extension-storage-mock.mjs';

const directory = resolve('apps/extension/.output/chrome-mv3');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (request, response) => {
  const path = resolve(directory, '.' + new URL(request.url, 'http://localhost').pathname);
  if (!path.startsWith(directory + sep)) { response.writeHead(404).end(); return; }
  try {
    const file = await readFile(path);
    response.writeHead(200, {
      'Content-Type': mime[extname(path)] ?? 'application/octet-stream',
      'Content-Security-Policy': "script-src 'self'; object-src 'none';",
    }).end(file);
  } catch { response.writeHead(404).end(); }
}).listen(0, '127.0.0.1');

let browser;
try {
  await once(server, 'listening');
  browser = await chromium.launch({ executablePath: process.env.RONOVA_CHROMIUM ?? '/usr/bin/chromium' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error));
  await mockExtensionStorage(page);
  await activateAccessibility(page);
  const base = `http://127.0.0.1:${server.address().port}`;
  await page.goto(base + '/options.html');
  await page.getByRole('heading', { name: 'Library', exact: true }).waitFor();
  await checkAccessibility(page, 'extension library');
  const save = page.getByRole('region', { name: 'Save a game' });
  for (const [id, title, mode] of [[123, 'Puzzle Game', 'coop'], [456, 'Adventure Game', 'solo']]) {
    await save.getByLabel('Title').fill(title);
    await save.getByLabel('Roblox game link').fill(`https://www.roblox.com/games/${id}/Example`);
    await save.getByLabel('Game mode').selectOption(mode);
    await save.getByRole('button', { name: 'Save game' }).click();
    await save.getByText('Game saved.').waitFor();
  }
  await page.reload();
  await page.getByRole('link', { name: 'Puzzle Game' }).waitFor();
  await page.getByRole('link', { name: 'Discover', exact: true }).click();
  await page.getByLabel('Preferred mode').selectOption('coop');
  await page.getByLabel('Rank by these preferences').check();
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await page.getByText('Matches your game mode preference.').waitFor();
  await page.getByRole('checkbox', { name: 'Puzzle Game' }).check();
  await page.getByRole('checkbox', { name: 'Adventure Game' }).check();
  await page.getByRole('table').waitFor();
  await page.getByRole('link', { name: 'Appearance' }).click();
  await page.getByLabel('Theme').selectOption('light');
  await page.getByText('Appearance updated.').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  await checkAccessibility(page, 'extension appearance in light theme');
  await page.getByLabel('Safe mode').check();
  await page.getByRole('link', { name: 'Radar', exact: true }).waitFor({ state: 'hidden' });
  await page.getByLabel('Safe mode').uncheck();
  await page.getByRole('link', { name: 'Radar', exact: true }).waitFor();
  await page.getByLabel('Focus mode').check();
  await page.getByRole('link', { name: 'Discover', exact: true }).waitFor({ state: 'hidden' });
  await page.getByRole('link', { name: 'Shield' }).click();
  await page.getByLabel('Check a link without opening it').fill('https://roblox.com.example.invalid');
  await page.getByRole('button', { name: 'Check address' }).click();
  await page.getByText(/This domain looks similar/).waitFor();
  await page.getByRole('link', { name: 'Planner', exact: true }).click();
  await page.getByLabel('Session name').fill('Test session');
  await page.getByRole('button', { name: 'Start timer' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Resume' }).waitFor();
  await page.getByRole('button', { name: 'Finish and log' }).click();
  await page.getByRole('listitem').filter({ hasText: 'Test session' }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.getByRole('link', { name: 'Help & shortcuts' }).click();
  await page.getByLabel('Shortcut label').fill('Example notes');
  await page.getByLabel('HTTPS address').fill('https://example.com/notes');
  await page.getByRole('button', { name: 'Add shortcut' }).click();
  assert.equal(await page.getByRole('link', { name: 'Example notes' }).getAttribute('href'), 'https://example.com/notes');
  const diagnostics = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download diagnostics' }).click();
  assert.equal((await diagnostics).suggestedFilename(), 'ronova-diagnostics.json');
  await page.getByRole('link', { name: 'Appearance' }).click();
  await page.locator('#display-language').selectOption('pl');
  await page.getByRole('heading', { name: 'Wygląd', exact: true, level: 1 }).waitFor();
  await page.getByRole('link', { name: 'Biblioteka' }).click();
  await page.getByRole('heading', { name: 'Zapisane gry' }).waitFor();
  await page.getByRole('link', { name: 'Puzzle Game' }).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'pl');
  await page.getByRole('link', { name: 'Prywatność' }).click();
  const localExport = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Eksportuj dane lokalne' }).click();
  assert.equal((await localExport).suggestedFilename(), 'ronova-local-data.json');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Usuń dane lokalne' }).click();
  await page.waitForFunction(() => localStorage.getItem('library.v1') === null);
  assert.equal(await page.evaluate(() => localStorage.getItem('library.v1')), null);
  assert.equal(await page.evaluate(() => localStorage.getItem('planner.v1')), null);
  assert.deepEqual(errors, []);
  console.log('Options panel passed in Chromium with mock extension storage: library, Discover, Appearance, Shield and Planner.');
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
