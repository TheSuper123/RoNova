import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dictionary, normalizeLocale } from '../packages/i18n/index.js';

test('Polish localization uses explicit fallback and does not resolve prototype keys', () => {
  assert.equal(normalizeLocale('pl-PL'), 'pl');
  assert.equal(normalizeLocale('fr-FR'), 'en');
  assert.equal(dictionary('pl', 'Saved games'), 'Zapisane gry');
  assert.equal(dictionary('pl', 'toString'), 'toString');
  assert.equal(dictionary('en', 'Saved games'), 'Saved games');
});
