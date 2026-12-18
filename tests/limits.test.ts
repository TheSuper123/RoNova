import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RequestBudget } from '../apps/api/limits.ts';

test('request budget recovers expired keys without evicting live limits', () => {
  const budget = new RequestBudget({ maximum: 1, windowMs: 2000, capacity: 2 });
  assert.equal(budget.consume('a', 1000), 0);
  assert.equal(budget.consume('b', 1000), 0);
  assert.equal(budget.consume('c', 1500), 2);
  assert.equal(budget.consume('a', 2000), 1);
  assert.equal(budget.consume('c', 3000), 0);
});
