import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canonicalLibrary, syncDecision } from '../apps/extension/sync-model.js';

test('pro library sync chooses safe directions and requires intervention for divergence', () => {
  const compare = (local: string, remote: string, baseline: string | null, localEmpty = false, remoteEmpty = false) =>
    syncDecision({ local, remote, baseline, localEmpty, remoteEmpty });
  assert.equal(compare('same', 'same', null), 'equal');
  assert.equal(compare('empty', 'remote', null, true), 'pull');
  assert.equal(compare('local', 'empty', null, false, true), 'push');
  assert.equal(compare('local', 'remote', null), 'conflict');
  assert.equal(compare('base', 'remote', 'base'), 'pull');
  assert.equal(compare('local', 'base', 'base'), 'push');
  assert.equal(compare('local', 'remote', 'base'), 'conflict');
  assert.deepEqual(canonicalLibrary([{ id: 'a', title: 'A', url: 'https://www.roblox.com/games/1', tags: [], note: '' }]),
    [{ id: 'a', title: 'A', url: 'https://www.roblox.com/games/1', tags: [], note: '', collection: '',
      createdAt: '1970-01-01T00:00:00.000Z' }]);
});
