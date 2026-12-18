import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comparisonRows, filterDiscover, rankGames } from '../apps/extension/discover.js';

test('Discover uses explicit matches and excludes archives', () => {
  const games = [{ title: 'A', language: 'PL' }, { title: 'B', genre: 'Puzzle', language: 'pl' },
    { title: 'C', genre: 'Puzzle', language: 'PL', archived: true }, { title: 'D' }];
  const ranked = rankGames(games, { genre: ' puzzle ', language: 'PL' });
  assert.deepEqual(ranked.map(({ game, matches }) => [game.title, matches]), [
    ['B', ['genre', 'language']], ['A', ['language']], ['D', []],
  ]);
  assert.deepEqual(rankGames(games, {}).map(({ game }) => game.title), ['A', 'B', 'D']);
});

test('comparison distinguishes missing values and personal ratings', () => {
  const rows = comparisonRows([{ rating: 5, genre: 'Puzzle' }, { mode: 'solo', rating: null }]);
  assert.deepEqual(rows[0], { label: 'Genre', values: ['Puzzle', null] });
  assert.deepEqual(rows[3], { label: 'Your rating', values: ['5', null] });
});

test('Discover filters by personal metadata and leaves missing data available by default', () => {
  const shared = { genre: 'Puzzle', language: 'PL', mode: 'coop', tags: ['Weekend'] };
  const full = { ...shared, title: 'Puzzle game' };
  const missing = { ...shared, title: 'Another', language: '' };
  const archive = { ...full, archived: true };
  assert.deepEqual(filterDiscover([full, missing, archive], { genre: ' puzzle ' }), [full, missing]);
  assert.deepEqual(filterDiscover([full, missing, archive], { query: 'weekend', knownOnly: true }), [full]);
  assert.deepEqual(filterDiscover([full], { mode: 'solo' }), []);
});
