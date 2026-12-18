import { modulesKey } from './modules.js';
import { canonicalLibrary, syncDecision } from './sync-model.js';
import { browser } from 'wxt/browser';

export const syncOrigin = import.meta.env.VITE_RONOVA_SYNC_ORIGIN ?? '';
export const syncKey = 'sync.v1';
const libraryKey = 'library.v1';

async function hash(games) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(games)));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function syncFetch(token, method, data) {
  const response = await fetch(syncOrigin + '/api/extension/library', {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(6000),
    cache: 'no-store', credentials: 'omit', redirect: 'error',
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error ?? 'Sync unavailable');
    error.status = response.status;
    throw error;
  }
  if (!Number.isSafeInteger(result.version) || result.version < 0 || !Array.isArray(result.games)) {
    throw new Error('Invalid sync response');
  }
  return result;
}

export async function connectSync(token) {
  if (!syncOrigin || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('Enter a valid library token.');
  await navigator.locks.request(syncKey, async () => {
    await browser.storage.local.set({ [syncKey]: { token, baseline: null, status: 'pending' } });
  });
  await runSync();
}

export async function disconnectSync() {
  await navigator.locks.request(syncKey, () => browser.storage.local.remove(syncKey));
}

export async function runSync(resolution) {
  if (!syncOrigin) return;
  await navigator.locks.request(syncKey, async () => {
    const stored = await browser.storage.local.get([syncKey, modulesKey]);
    const connection = stored[syncKey];
    if (!connection?.token) return;
    if (stored[modulesKey]?.safe) {
      if (connection.status !== 'paused') await browser.storage.local.set({ [syncKey]: { ...connection, status: 'paused' } });
      return;
    }
    let status = 'synced';
    try {
      const remote = await syncFetch(connection.token, 'GET');
      const remoteGames = canonicalLibrary(remote.games);
      const remoteHash = await hash(remoteGames);
      await navigator.locks.request(libraryKey, async () => {
        const library = await browser.storage.local.get(libraryKey);
        const localGames = canonicalLibrary(library[libraryKey] ?? []);
        const localHash = await hash(localGames);
        const choice = resolution ?? syncDecision({ local: localHash, remote: remoteHash,
          baseline: connection.baseline, localEmpty: !localGames.length, remoteEmpty: !remoteGames.length });
        if (choice === 'conflict') { status = 'conflict'; return; }
        if (choice === 'pull') await browser.storage.local.set({ [libraryKey]: remoteGames });
        if (choice === 'push') {
          const saved = await syncFetch(connection.token, 'POST', { baseVersion: remote.version, games: localGames });
          connection.baseline = await hash(canonicalLibrary(saved.games));
        } else connection.baseline = remoteHash;
      });
    } catch (error) {
      status = error.status === 401 ? 'expired' : error.status === 403 ? 'no-pro'
        : error.status === 409 ? 'pending' : 'offline';
    }
    await browser.storage.local.set({ [syncKey]: { ...connection, status } });
  });
}
