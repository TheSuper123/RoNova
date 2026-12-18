import { ApiMetrics } from './metrics.ts';
import { Pool } from 'pg';
import { decodeExchangeSecret } from '../../packages/shared/identity-assertion.ts';
import { createApi } from './http.ts';
import type { PatroniteAdapter } from './patronite.ts';
import { PostgresRoNova } from './postgres.ts';

const postgres = process.env.RONOVA_POSTGRES_URL;
const rawKey = process.env.RONOVA_IDENTITY_EXCHANGE_KEY;
if (!postgres || !rawKey) throw new Error('Configure PostgreSQL and the internal identity exchange key.');

const endpoint = new URL(postgres);
if (!['postgres:', 'postgresql:'].includes(endpoint.protocol)
    || [...endpoint.searchParams.keys()].some((key) => key.startsWith('ssl'))) {
  throw new Error('Use a PostgreSQL connection URL without embedded SSL overrides.');
}
const local = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname);
const pool = new Pool({ connectionString: postgres, connectionTimeoutMillis: 3000,
  statement_timeout: 5000, ssl: local ? undefined : { rejectUnauthorized: true } });

const unavailablePatronite: PatroniteAdapter = {
  async confirmLink() { throw new Error('Patronite integration unavailable'); },
  async readPatronage() { throw new Error('Patronite integration unavailable'); },
};
const service = new PostgresRoNova({
  database: pool, adapter: unavailablePatronite, profile: 'unconfigured', tier: 'unconfigured',
});
const metrics = new ApiMetrics();
const server = createApi(service, {
  key: decodeExchangeSecret(rawKey),
  issue: ({ account, nonce, expires }) => service.provisionSession(account, { nonce, expires }),
}, (observation) => metrics.record(observation));
await service.checkReadiness();
server.listen(3000, '127.0.0.1', () => console.log('RoNova API listening on loopback.'));
const report = setInterval(() => {
  console.log(JSON.stringify({ type: 'ronova-api-metrics', ...metrics.snapshot() }));
}, 60_000);
report.unref();
function stop() { clearInterval(report); server.close(() => void pool.end()); }
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
