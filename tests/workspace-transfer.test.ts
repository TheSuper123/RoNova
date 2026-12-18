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

test('saved comparisons avoid duplicate slots and rules preserve unmatched and archived games', async () => {
  const { assignCollection } = await import('../packages/shared/workspace.ts');
  const comparison = { id: 'my-comparison', title: 'Weekend', gameIds: ['one', 'two'] };
  const rule = { id: 'rule', tag: 'Solo', collection: 'Quiet games' };
  const parsed = parseWorkspace({ notes: '', comparisons: [comparison], collectionRules: [rule] });
  assert.deepEqual(parsed.comparisons, [comparison]);
  assert.throws(() => parseWorkspace({ notes: '', comparisons: [{ ...comparison, gameIds: ['one', 'one'] }] }));
  const one = { id: 'one', title: 'Puzzle', url: 'https://www.roblox.com/games/1', tags: ['solo'], note: '', collection: '' };
  const two = { ...one, id: 'two', archived: true };
  const three = { ...one, id: 'three', tags: ['soloist'] };
  assert.deepEqual(assignCollection([one, two, three], rule), [{ ...one, collection: 'Quiet games' }, two, three]);
});

test('saved library filters validate persisted choices and exclude archives unless requested', async () => {
  const { filterWorkspaceGames } = await import('../packages/shared/workspace.ts');
  const filter = { id: 'my-filter', title: 'Weekend', query: 'solo', mode: 'solo', collection: 'puzzles', includeArchive: false };
  assert.deepEqual(parseWorkspace({ notes: '', filters: [filter] }).filters, [filter]);
  assert.throws(() => parseWorkspace({ notes: '', filters: [{ ...filter, mode: 'unknown' }] }));
  const game = { id: 'one', title: 'Game', url: 'https://www.roblox.com/games/1', tags: ['Solo'], note: '',
    collection: 'Puzzles', mode: 'solo' };
  const archived = { ...game, id: 'two', archived: true };
  assert.deepEqual(filterWorkspaceGames([game, archived], filter), [game]);
  assert.deepEqual(filterWorkspaceGames([game, archived], { ...filter, includeArchive: true }), [game, archived]);
});
