import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comparisonRows, rankGames } from '../apps/extension/discover.js';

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
  assert.deepEqual(rows[0], { label: 'Genre', values: ['Puzzle', 'Unknown'] });
  assert.deepEqual(rows[3], { label: 'Your rating', values: ['5', 'Unknown'] });
});
