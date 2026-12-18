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

test('passport validates personal fields and filters legacy, archived and pinned games', async () => {
  const { passportFields, visibleGames } = await import('../apps/extension/model.js');
  const form = new FormData();
  form.set('status', 'today');
  form.set('rating', '5');
  form.set('collection', 'Team');
  form.set('pinned', 'on');
  const details = passportFields(form);
  const legacy = { title: 'Earlier', tags: [], note: '' };
  const entry = { ...legacy, ...details, title: 'Team play' };
  const archived = { ...entry, archived: true };
  assert.deepEqual(visibleGames([legacy, archived, entry]), [entry, legacy]);
  assert.deepEqual(visibleGames([legacy, archived, entry], { scope: 'today', collection: 'Team' }), [entry]);
  assert.deepEqual(visibleGames([legacy, archived, entry], { scope: 'archived' }), [archived]);
  form.set('rating', '6');
  assert.throws(() => passportFields(form));
});
