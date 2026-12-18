import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appendJournal, beginSession, elapsed, emptyPlanner, finishSession, togglePause } from '../apps/extension/planner.js';

test('planner time survives reload and excludes paused time', () => {
  let state = beginSession(emptyPlanner(), { title: 'Puzzle', goal: 'Try a level', minutes: 20 }, 1000);
  assert.throws(() => beginSession(state, { title: 'Other', goal: '', minutes: 20 }, 2000));
  state = togglePause(state, 3000);
  assert.equal(elapsed(state.active!, 15000), 2000);
  state = JSON.parse(JSON.stringify(state));
  state = togglePause(state, 16000);
  state = finishSession(state, 20000);
  assert.equal(state.active, null);
  assert.deepEqual(state.journal[0], { title: 'Puzzle', note: 'Try a level', date: 20000, elapsed: 6000 });
});

test('manual journal entries do not imply measured time', () => {
  const state = appendJournal(emptyPlanner(), { title: ' Puzzle ', note: 'Finished a level' }, 1000);
  assert.equal(state.journal[0].elapsed, null);
  assert.throws(() => appendJournal(state, { title: 'Puzzle', note: ' ' }, 1001));
});
