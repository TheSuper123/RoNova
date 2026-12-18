import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import readline from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';


export async function withDemoServices(run) {
  const web = spawn(process.execPath, [
    'node_modules/next/dist/bin/next', 'start', 'apps/web', '-H', '127.0.0.1', '-p', '3001',
  ], { stdio: 'inherit', env: { ...process.env, RONOVA_WEB_DEMO: '1', NEXT_TELEMETRY_DISABLED: '1' } });
  const api = spawn(process.execPath, ['apps/api/demo.ts'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const timeout = setTimeout(() => { api.kill(); web.kill(); }, 15_000);
  const root = 'http://localhost:3001';
  try {
    let token, code;
    for await (const line of readline.createInterface({ input: api.stdout })) {
      if (line.startsWith('Temporary demo token:')) token = line.split(': ')[1];
      if (line.startsWith('One-time demo link code:')) code = line.split(': ')[1];
      if (token && code) break;
    }
    assert.ok(token && code);
    let page;
    for (let attempt = 0; attempt < 30 && !page; attempt++) {
      page = await fetch(root).catch(() => undefined);
      if (!page) await delay(100);
    }
    assert.equal(page?.status, 200);
    await run({ root, page, token, code });
  } finally {
    clearTimeout(timeout);
    await Promise.all([api, web].map(async (child) => {
      if (child.exitCode !== null || child.signalCode !== null) return;
      child.kill('SIGTERM');
      await once(child, 'exit');
    }));
  }
}
