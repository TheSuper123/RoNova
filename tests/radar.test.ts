import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMetrics, projectTrend } from '../apps/extension/radar.js';

const raw = (samples: { at: string; players: number }[]) => JSON.stringify({
  version: 1, projects: [{ name: 'Creator project', samples }],
});
test('Radar sorts dates, measures trend with coverage and handles zero baseline', () => {
  const samples = [{ at: '2026-03-07T10:00:00Z', players: 14 }, { at: '2026-03-01T10:00:00Z', players: 0 },
    { at: '2026-03-04T10:00:00Z', players: 5 }];
  const [project] = parseMetrics(raw(samples));
  const end = Date.parse('2026-03-07T10:00:00Z');
  const trend = projectTrend(project, '7d', end);
  assert.equal(trend.change, 14);
  assert.equal(trend.percent, null);
  assert.equal(trend.rising, true);
  assert.equal(projectTrend(project, '24h', end).rising, false);
  assert.equal(projectTrend(project, '24h', end).hasGaps, true);
  assert.throws(() => parseMetrics(raw([...samples, samples[0]])));
  assert.throws(() => parseMetrics(raw([{ at: '2026-02-31T10:00:00Z', players: 1 }])));
});
