import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterGames, gameFields, normalizeGameLink } from '../apps/extension/model.js';

test('copies the Roblox game identity without query data or fragments', () => {
  assert.equal(normalizeGameLink('https://roblox.com/games/123/Example?ref=secret#section'),
    'https://www.roblox.com/games/123');
  for (const link of ['javascript:alert(1)', 'http://roblox.com/games/123',
    'https://roblox.com.example.com/games/123', 'https://someone@roblox.com/games/123',
    'https://roblox.com/users/123', 'https://roblox.com:444/games/123']) {
    assert.throws(() => normalizeGameLink(link));
  }
});

test('formats manually saved data and searches titles, tags and notes', () => {
  const form = new FormData();
  form.set('title', '  Trail  ');
  form.set('url', 'https://www.roblox.com/games/123');
  form.set('tags', ' co-op, cozy, co-op, ');
  form.set('note', 'Try again Friday');
  const game = gameFields(form);
  assert.deepEqual(game.tags, ['co-op', 'cozy']);
  assert.equal(game.title, 'Trail');
  for (const match of ['trail', 'co-op', '  FRIDAY ']) {
    assert.deepEqual(filterGames([game], match), [game]);
  }
  assert.deepEqual(filterGames([game], 'no match'), []);
});
