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

test('Creator compares like test runs and validates imported private project data', async () => {
  const { compareCreatorRuns, creatorRun, parseProjects } = await import('../apps/extension/creator.js');
  const first = creatorRun({ name: 'Release smoke', elapsed: '15.5', passed: '5', total: '8' }, 1000);
  const next = creatorRun({ name: 'Release smoke', elapsed: '9.25', passed: '8', total: '8' }, 2000);
  assert.deepEqual(compareCreatorRuns(first, next), { additionalPassed: 3, timeDifference: -6.25 });
  assert.equal(compareCreatorRuns(first, { ...next, total: 9 }), null);
  const project = { id: 'release', title: 'Release', notes: '', release: '',
    tasks: [{ label: 'Test', done: true }], runs: [next, first] };
  assert.deepEqual(parseProjects(JSON.stringify({ version: 1, projects: [project] })), [project]);
  assert.throws(() => parseProjects(JSON.stringify({ version: 1, projects: [project, project] })));
});
