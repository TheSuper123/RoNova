import { spawn } from 'node:child_process';

const commands = [
  ['apps/api/local-production.ts'],
  ['node_modules/next/dist/bin/next', 'start', 'apps/web', '-p', '3001', '-H',
    process.env.RONOVA_WEB_BIND ?? '127.0.0.1'],
];
const live = new Set();
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of live) child.kill('SIGTERM');
  setTimeout(() => {
    for (const child of live) child.kill('SIGKILL');
  }, 5000).unref();
}

for (const args of commands) {
  const child = spawn(process.execPath, args, { stdio: 'inherit' });
  live.add(child);
  child.once('error', () => { live.delete(child); stop(1); });
  child.once('exit', () => { live.delete(child); stop(1); });
}
process.once('SIGINT', () => stop(0));
process.once('SIGTERM', () => stop(0));
