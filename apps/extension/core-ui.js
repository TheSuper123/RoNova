import { diagnostics, shortcutEntry } from './core.js';
import { t } from './locale.js';
import { downloadJson } from './settings-ui.js';

const key = 'shortcuts.v1';

export function initCore() {
  const form = document.querySelector('#shortcut-form');
  const list = document.querySelector('#custom-shortcuts');
  const status = document.querySelector('#shortcut-status');

  function render(entries) {
    list.replaceChildren();
    for (const entry of entries) {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.title = new URL(entry.url).hostname;
      link.textContent = entry.title;
      link.href = entry.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'secondary';
      remove.textContent = t('Remove');
      remove.addEventListener('click', () => void store((current) => current.filter(({ id }) => id !== entry.id)));
      row.append(link, ' ', remove);
      list.append(row);
    }
  }

  async function store(transition) {
    try {
      await navigator.locks.request(key, async () => {
        const saved = await chrome.storage.local.get(key);
        const next = transition(saved[key] ?? []);
        await chrome.storage.local.set({ [key]: next });
        render(next);
      });
      status.textContent = t('Shortcuts saved.');
      return true;
    } catch (error) {
      status.textContent = error.message || 'Could not save your shortcuts.';
      return false;
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (await store((current) => [
      ...current, { id: crypto.randomUUID(), ...shortcutEntry(String(data.get('title')), String(data.get('url')), current) },
    ])) form.reset();
  });

  chrome.storage.local.get(key).then((data) => render(data[key] ?? []))
    .catch(() => { status.textContent = 'Could not load shortcuts.'; });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[key]) render(changes[key].newValue ?? []);
  });

  const version = chrome.runtime?.getManifest().version;
  document.querySelector('#extension-version').textContent = version ?? '0.1.0';
  document.querySelector('#download-diagnostics').addEventListener('click', async () => {
    const permissions = await chrome.permissions.getAll().catch(() => ({}));
    downloadJson('ronova-diagnostics.json', diagnostics(version, document.documentElement.lang, permissions.permissions ?? []));
  });
}
