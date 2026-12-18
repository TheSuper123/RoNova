import { createApi } from './http.ts';
import { SimulatedPatronite } from './patronite.ts';
import { RoNova } from './service.ts';

const adapter = new SimulatedPatronite();
const service = new RoNova({ path: ':memory:', adapter, profile: 'demo', tier: 'pro' });
const token = service.provisionSession('demo');
adapter.setPatronage({
  patronId: 'demo-patron', profile: 'demo', version: 1, renewal: 'enabled',
  payments: [{ id: 'demo-payment', tier: 'pro', state: 'paid',
    startsAt: Date.now() - 1_000, endsAt: Date.now() + 3_600_000 }],
});
const code = adapter.issueLink('demo', 'demo-patron');
const server = createApi(service);
server.listen(3000, '127.0.0.1', () => {
  console.log('RoNova simulation on http://127.0.0.1:3000');
  console.log('Temporary demo token:', token);
  console.log('One-time demo link code:', code);
});

let reconciliation: Promise<unknown> | undefined;
const timer = setInterval(() => {
  if (reconciliation) return;
  reconciliation = service.reconcile().then(({ failed }) => {
    if (failed) console.error('Simulated reconciliation failures:', failed);
  }).finally(() => { reconciliation = undefined; });
}, 30_000);
process.once('SIGINT', () => {
  clearInterval(timer);
  server.close(async () => {
    await reconciliation;
    service.close();
  });
});
