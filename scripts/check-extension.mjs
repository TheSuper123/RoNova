import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const directory = new URL('../apps/extension/.output/chrome-mv3/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json', directory), 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.deepEqual(manifest.permissions, ['storage', 'alarms']);
assert.deepEqual(manifest.optional_permissions, ['notifications']);
assert.ok(manifest.background.service_worker);
assert.equal(manifest.host_permissions, undefined);
assert.equal(manifest.content_scripts, undefined);
const configuredOrigin = process.env.VITE_RONOVA_SYNC_ORIGIN;
if (configuredOrigin) {
  const url = new URL(configuredOrigin);
  assert.deepEqual(manifest.optional_host_permissions, [url.protocol + '//' + url.hostname + '/*']);
} else assert.equal(manifest.optional_host_permissions, undefined);
assert.equal(manifest.content_security_policy.extension_pages, "script-src 'self'; object-src 'none';");
for (const path of [manifest.action.default_popup, manifest.options_ui.page]) {
  const page = await readFile(new URL(path, directory), 'utf8');
  assert.match(page, /<script[^>]+src="\/(?:chunks|assets)\//);
  assert.doesNotMatch(page, /<script[^>]+src="(?:https?:)?\/\//i);
}
console.log('Chromium package passed: MV3, local scripts only, limited permissions, no host access.');
