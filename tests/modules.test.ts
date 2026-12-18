import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultModules, parseModules, shownModules } from '../apps/extension/modules.js';
import { defaultAppearance } from '../apps/extension/preferences.js';
test('module layout preserves order, hides disabled modules and keeps safe mode independent of preferences', () => {
  const config = defaultModules();
  config.order.reverse();
  config.hidden = ['planner'];
  assert.equal(shownModules(parseModules(config), defaultAppearance)[0], 'market');
  assert.deepEqual(shownModules({ ...config, safe: true }, defaultAppearance), ['discover']);
  assert.deepEqual(shownModules({ ...config, safe: true }, { ...defaultAppearance, focus: true }), []);
  assert.throws(() => parseModules({ ...config, order: [...config.order, 'shield'] }));
});
