import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completeDue, makeReminder } from '../apps/extension/reminders.js';
test('only due reminders are completed and a completed reminder cannot fire twice', () => {
  const future = makeReminder({ id: 'later', title: 'Return', when: 200_000 }, 0);
  const due = makeReminder({ id: 'soon', title: ' Review ', when: 60_000 }, 0);
  const first = completeDue([future, due], 70_000);
  assert.deepEqual(first.due, [{ ...due, title: 'Review' }]);
  assert.equal(first.next[1].completedAt, 70_000);
  assert.deepEqual(completeDue(first.next, 80_000).due, []);
  assert.throws(() => makeReminder({ id: 'past', title: 'Oops', when: 59_999 }, 0));
});
