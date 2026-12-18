import { Pool } from 'pg';
import { createApi } from './http.ts';
import { SimulatedPatronite } from './patronite.ts';
import { PostgresRoNova } from './postgres.ts';

const connectionString = process.env.RONOVA_POSTGRES_URL;
if (!connectionString) throw new Error('Set RONOVA_POSTGRES_URL to a migrated development database.');
const endpoint = new URL(connectionString);
if (!['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)) {
  throw new Error('The simulated payment launcher requires a loopback PostgreSQL instance.');
}

const database = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 3000 });
const adapter = new SimulatedPatronite();
const service = new PostgresRoNova({ database, adapter, profile: 'demo', tier: 'pro' });
const id = 'pg-demo-' + crypto.randomUUID();
const patronId = 'payment-' + id;
const token = await service.provisionSession(id);
adapter.setPatronage({
  patronId, profile: 'demo', version: 1, renewal: 'enabled',
  payments: [{ id: 'demo', tier: 'pro', state: 'paid', startsAt: Date.now() - 1000, endsAt: Date.now() + 3_600_000 }],
});
const code = adapter.issueLink(id, patronId);
const server = createApi(service);
server.listen(3000, '127.0.0.1', () => {
  console.log('RoNova PostgreSQL simulation on http://127.0.0.1:3000');
  console.log('Temporary demo token:', token);
  console.log('One-time demo link code:', code);
});

function stop() {
  server.close(async () => {
    try { await service.delete(id); } finally { await database.end(); }
  });
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
