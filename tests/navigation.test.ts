import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeSection } from '../apps/extension/navigation.js';
test('dashboard navigates away from unavailable modules and handles unknown links', () => {
  assert.equal(activeSection('#discover', true), 'discover');
  assert.equal(activeSection('#discover', false), 'library');
  assert.equal(activeSection('#appearance', false), 'appearance');
  assert.equal(activeSection('#unknown', true), 'library');
});
