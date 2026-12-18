import { eraseKeys, localDataBundle } from './local-data.js';
import { t } from './locale.js';
import { downloadJson } from './settings-ui.js';
import { syncOrigin } from './sync.js';

async function locked(keys, operation) {
  const [key, ...remaining] = keys;
  return key ? navigator.locks.request(key, () => locked(remaining, operation)) : operation();
}

export function initLocalData() {
  const status = document.querySelector('#local-data-status');
  document.querySelector('#export-local-data').addEventListener('click', async () => {
    try {
      // The export reads only the keys it can write to a file. It never reads auth credentials.
      const keys = eraseKeys.filter((key) => key !== 'sync.v1');
      const stored = await chrome.storage.local.get(keys);
      downloadJson('ronova-local-data.json', localDataBundle(stored, document.querySelector('#include-server-links').checked));
      status.textContent = t('Local data exported.');
    } catch { status.textContent = t('Could not export local data.'); }
  });
  document.querySelector('#erase-local-data').addEventListener('click', async () => {
    if (!confirm(t('Delete all RoNova data on this device and disconnect sync? Your cloud workspace will be kept.'))) return;
    try {
      await locked(eraseKeys, () => chrome.storage.local.remove([...eraseKeys]));
      const origin = syncOrigin ? new URL(syncOrigin) : null;
      if (origin) await chrome.permissions.remove({ origins: [origin.protocol + '//' + origin.hostname + '/*'] });
      status.textContent = t('Local RoNova data removed.');
      // Refresh modules which cached a local snapshot.
      setTimeout(() => location.reload(), 1200);
    } catch { status.textContent = t('Could not remove all local data.'); }
  });
}
