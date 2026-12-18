import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkPassport, normalizeServerLink } from '../apps/extension/links.js';

test('Lens returns a public identity and strips private access parameters', () => {
  assert.deepEqual(linkPassport('https://roblox.com/games/123/Title?privateServerLinkCode=abcdef0123'), {
    kind: 'game', id: '123', url: 'https://www.roblox.com/games/123',
  });
  assert.equal(linkPassport('https://www.roblox.com/catalog/129/Item').kind, 'item');
  assert.throws(() => linkPassport('https://www.roblox.com.example.com/games/123'));
});

test('server bookmarks preserve only official join parameters', () => {
  assert.equal(normalizeServerLink('https://roblox.com/share?type=Server&code=abcdef0123&next=https://other.example'),
    'https://www.roblox.com/share?type=Server&code=abcdef0123');
  assert.equal(normalizeServerLink('https://roblox.com/games/123/Title?privateServerLinkCode=abcdef0123&x=3'),
    'https://www.roblox.com/games/123?privateServerLinkCode=abcdef0123');
  assert.throws(() => normalizeServerLink('https://roblox.com/share?type=Server&code=abcdef0123&code=abcdef0456'));
  assert.throws(() => normalizeServerLink('https://roblox.com/share?type=Experience&code=abcdef0123'));
});
