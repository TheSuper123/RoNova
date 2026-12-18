import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseLibraryBackup } from '../apps/extension/library-backup.js';

const game = { id: 'a', title: 'Puzzle', url: 'https://www.roblox.com/games/123', tags: ['solo'],
  note: '', createdAt: '2026-03-01T12:00:00.000Z' };
const backup = (games: unknown[]) => JSON.stringify({ version: 1, games });

test('restore loads legacy backups and preserves current Passport data', () => {
  const legacy = parseLibraryBackup(backup([game]))[0];
  assert.equal(legacy.status, 'backlog');
  assert.equal(legacy.rating, null);
  const current = { ...legacy, status: 'today', rating: 5, favorite: true, goal: 'Try challenge' };
  assert.deepEqual(parseLibraryBackup(backup([current])), [current]);
});

test('restore rejects invalid links, wrong versions and duplicate identities', () => {
  assert.throws(() => parseLibraryBackup(backup([{ ...game, url: 'javascript:alert(1)' }])));
  assert.throws(() => parseLibraryBackup(JSON.stringify({ version: 2, games: [game] })));
  assert.throws(() => parseLibraryBackup(backup([game, { ...game, id: 'b' }])));
  assert.throws(() => parseLibraryBackup(backup([game, { ...game, url: 'https://www.roblox.com/games/456' }])));
});
