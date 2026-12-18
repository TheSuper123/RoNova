import assert from 'node:assert/strict';
import { test } from 'node:test';
import { marketSummary, normalizeItemLink, parseRobux } from '../apps/extension/market.js';

test('Market keeps unknown prices distinct from zero and reports known budget balance', () => {
  assert.deepEqual(marketSummary([{ price: 250 }, { price: 0 }, { price: null }], 200),
    { subtotal: 250, missing: 1, remaining: -50 });
  assert.equal(parseRobux('', true), null);
  assert.equal(parseRobux('0', true), 0);
  for (const value of ['-2', '2.5', 'Infinity', '1e3', '100000000']) assert.throws(() => parseRobux(value));
});

test('Market links can only open the official item page without query data', () => {
  assert.equal(normalizeItemLink('https://roblox.com/catalog/129/Item?x=3'), 'https://www.roblox.com/catalog/129');
  assert.throws(() => normalizeItemLink('https://example.com/catalog/129'));
  assert.throws(() => normalizeItemLink('https://roblox.com@other.example/catalog/129'));
});

test('market sorting compares known prices without presenting missing prices as cheap', async () => {
  const { orderMarket } = await import('../apps/extension/market.js');
  const values = [{ price: null }, { price: 99 }, { price: 0 }];
  assert.deepEqual(orderMarket(values, 'ascending').map(({ price }) => price), [0, 99, null]);
  assert.deepEqual(orderMarket(values, 'descending').map(({ price }) => price), [99, 0, null]);
  assert.equal(orderMarket(values, 'original'), values);
});
