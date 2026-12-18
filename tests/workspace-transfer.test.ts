import assert from 'node:assert/strict';
import { test } from 'node:test';
import { libraryTransfer, parseWorkspace, readLibraryTransfer } from '../packages/shared/workspace.ts';
import { parseLibraryBackup } from '../apps/extension/library-backup.js';

test('workspace transfers preserve Passport fields and remain valid extension backups', () => {
  const game = { id: 'one', title: 'Puzzle', url: 'https://www.roblox.com/games/123', tags: ['solo'],
    note: 'Private', createdAt: '2026-03-01T12:00:00.000Z', status: 'today', favorite: true, rating: 5 };
  const games = readLibraryTransfer(JSON.stringify({ version: 1, games: [game] }));
  assert.deepEqual(games, [{ ...game, collection: '' }]);
  assert.deepEqual(parseWorkspace({ notes: '', games }).games, games);
  const [roundTrip] = parseLibraryBackup(JSON.stringify(libraryTransfer(games)));
  assert.equal(roundTrip.rating, 5);
  assert.equal(roundTrip.status, 'today');
  assert.equal(roundTrip.createdAt, game.createdAt);
  assert.throws(() => parseWorkspace({ notes: '', games: [{ ...games[0], favorite: 'yes' }] }));
});

test('appearance profiles synchronize only validated, versionable theme data', async () => {
  const { defaultAppearance } = await import('../packages/shared/appearance.ts');
  const profile = { id: 'my-theme', title: 'Focus', appearance: { ...defaultAppearance, focus: true, extra: 'ignored' } };
  const expected = { id: 'my-theme', title: 'Focus', appearance: { ...defaultAppearance, focus: true } };
  assert.deepEqual(parseWorkspace({ notes: '', profiles: [profile] }).profiles, [expected]);
  assert.throws(() => parseWorkspace({ notes: '', profiles: [profile, profile] }));
  assert.throws(() => parseWorkspace({ notes: '', profiles: [{ ...profile, appearance: { ...defaultAppearance, theme: 'url()' } }] }));
});
