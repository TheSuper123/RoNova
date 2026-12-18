import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completeTask, creatorProject } from '../apps/extension/creator.js';
test('Creator validates release dates and deduplicates private checklist entries', () => {
  const input = { title: 'Update', release: '2028-02-29', tasks: 'QA\n QA \n Release notes ', notes: 'Private' };
  const draft = creatorProject(input);
  const completed = completeTask(draft, 'QA', true);
  assert.deepEqual(completed.tasks, [{ label: 'QA', done: true }, { label: 'Release notes', done: false }]);
  assert.equal(draft.tasks[0].done, false);
  assert.throws(() => creatorProject({ ...input, release: '2027-02-29' }));
  assert.throws(() => creatorProject({ ...input, title: ' ' }));
});
