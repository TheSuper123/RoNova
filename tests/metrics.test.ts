import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApi } from '../apps/api/http.ts';
import { ApiMetrics } from '../apps/api/metrics.ts';
import { SimulatedPatronite } from '../apps/api/patronite.ts';
import { RoNova } from '../apps/api/service.ts';

test('production observations aggregate status groups and latency without request content', () => {
  const metrics = new ApiMetrics();
  metrics.record({ status: 204, durationMs: 100 });
  metrics.record({ status: 429, durationMs: 24 });
  metrics.record({ status: 503, durationMs: 1200 });
  assert.deepEqual(metrics.snapshot(), { total: 3, successful: 1, rejected: 1, failed: 1,
    latencyMs: { upTo25: 1, upTo100: 1, upTo250: 0, upTo1000: 0, over1000: 1 } });
});

test('readiness turns unavailable when the database cannot answer and observation contains no identifiers', async (t) => {
  const service = new RoNova({ adapter: new SimulatedPatronite(), path: ':memory:', profile: 'demo', tier: 'pro' });
  const observations: unknown[] = [];
  const server = createApi(service, undefined, (event) => observations.push(event)).listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  await once(server, 'listening');
  const bound = server.address();
  assert.ok(bound && typeof bound !== 'string');
  const url = `http://127.0.0.1:${bound.port}/v1/status`;
  assert.equal((await fetch(url)).status, 200);
  service.close();
  assert.equal((await fetch(url)).status, 503);
  assert.deepEqual(observations.map((item) => Object.keys(item as object).sort()),
    [['durationMs', 'status'], ['durationMs', 'status']]);
});
