import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyLink, defaultAppearance, importAppearance } from '../apps/extension/preferences.js';

test('appearance imports only supported fields and version', () => {
  const appearance = { ...defaultAppearance, theme: 'light', focus: true, extra: '<script>' };
  const expected = { ...defaultAppearance, theme: 'light', focus: true };
  assert.deepEqual(importAppearance(JSON.stringify({ version: 1, appearance })), expected);
  assert.throws(() => importAppearance(JSON.stringify({ version: 2, appearance })));
  assert.throws(() => importAppearance(JSON.stringify({ version: 1, appearance: { ...appearance, theme: 'url()' } })));
});

test('Shield distinguishes allowed domains, lookalikes and invalid URLs without fetching', () => {
  assert.equal(classifyLink('https://www.roblox.com/games/1'), 'official');
  assert.equal(classifyLink('https://roblox.com.evil.example/games/1'), 'similar');
  assert.equal(classifyLink('https://roblox.com@evil.example/games/1'), 'unsafe');
  assert.equal(classifyLink('javascript:alert(1)'), 'unsafe');
  assert.equal(classifyLink('https://example.com/roblox.com'), 'external');
  assert.equal(classifyLink('www.roblox.com'), 'invalid');
});
