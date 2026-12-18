import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eraseKeys, localDataBundle } from '../apps/extension/local-data.js';
test('local data export excludes sync credentials and requires opt-in for private bookmarks', () => {
  const stored = { 'sync.v1': { token: 'sensitive' }, 'library.v1': [{ id: 'one' }],
    'servers.v1': [{ url: 'https://www.roblox.com/share?code=private&type=Server' }],
    'planner.v1': { journal: [] }, unrelated: { secret: true } };
  assert.deepEqual(localDataBundle(stored), { version: 1, data: { library: [{ id: 'one' }], planner: { journal: [] } } });
  assert.equal(localDataBundle(stored, true).data.privateServerBookmarks?.length, 1);
  assert.ok(eraseKeys.includes('sync.v1'));
});
