import { connectSync, disconnectSync, runSync, syncKey, syncOrigin } from './sync.js';

const labels = {
  pending: 'Waiting to sync.',
  paused: 'Synchronization is paused in safe mode.',
  synced: 'Library synchronized.',
  conflict: 'The cloud and this device both have different changes. Choose which library to keep.',
  expired: 'This token expired or was revoked. Create a new token from your RoNova account.',
  'no-pro': 'Pro access is inactive. Your local library is still available.',
  offline: 'Could not sync this library. Check connectivity, then try again.',
};

export function initSync() {
  const form = document.querySelector('#sync-form');
  const status = document.querySelector('#sync-status');
  const controls = document.querySelector('#sync-controls');
  const conflict = document.querySelector('#sync-conflict');
  if (!syncOrigin) {
    form.hidden = true;
    status.textContent = 'This build has no sync server configured.';
    return;
  }
  const endpoint = new URL(syncOrigin);
  const hostPattern = endpoint.protocol + '//' + endpoint.hostname + '/*';
  function show(connection) {
    form.hidden = !!connection && connection.status !== 'expired';
    controls.hidden = !connection;
    conflict.hidden = connection?.status !== 'conflict';
    status.textContent = connection ? labels[connection.status] : 'This library is local.';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      if (!await chrome.permissions.request({ origins: [hostPattern] })) {
        status.textContent = 'Sync was left disabled.';
        return;
      }
      const token = form.elements.token.value.trim();
      form.reset();
      await connectSync(token);
    } catch (error) {
      status.textContent = error.message || 'Could not connect sync.';
    }
  });
  document.querySelector('#sync-now').addEventListener('click', () => { void runSync(); });
  document.querySelector('#sync-stop').addEventListener('click', async () => {
    await disconnectSync();
    await chrome.permissions.remove({ origins: [hostPattern] });
  });
  document.querySelector('#sync-local').addEventListener('click', () => {
    if (confirm('Replace the cloud library with this device’s library?')) void runSync('push');
  });
  document.querySelector('#sync-cloud').addEventListener('click', () => {
    if (confirm('Replace this device’s library with the cloud library?')) void runSync('pull');
  });
  void chrome.storage.local.get(syncKey).then((data) => show(data[syncKey]));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[syncKey]) show(changes[syncKey].newValue);
  });
}
