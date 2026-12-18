import { t } from './locale.js';
import { classifyLink, defaultAppearance, importAppearance, validateAppearance } from './preferences.js';

const key = 'appearance.v1';
const verdicts = {
  official: 'This address uses a recognized Roblox domain. Check the page and context before sharing personal information.',
  similar: 'This domain looks similar to Roblox or uses an encoded international name. Verify the destination.',
  unsafe: 'Use an HTTPS address with no embedded credentials or custom port.',
  invalid: 'Enter a complete web address.',
  external: 'This address is outside the recognized Roblox domains.',
};

export function downloadJson(filename, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function initSettings() {
  const form = document.querySelector('#appearance-form');
  const message = document.querySelector('#appearance-message');
  let appearance = defaultAppearance;

  function apply(next) {
    appearance = next;
    for (const [field, value] of Object.entries(next)) {
      const input = form.elements[field];
      if (typeof value === 'boolean') input.checked = value;
      else input.value = value;
      document.documentElement.dataset[field] = String(value);
    }
  }

  async function save(next) {
    try {
      await chrome.storage.local.set({ [key]: next });
      apply(next);
      message.textContent = t('Appearance updated.');
    } catch {
      message.textContent = 'Could not save your settings.';
    }
  }

  form.addEventListener('change', () => {
    const data = new FormData(form);
    const values = Object.fromEntries(Object.entries(defaultAppearance).map(([field, initial]) => [
      field, typeof initial === 'boolean' ? data.has(field) : data.get(field),
    ]));
    void save(validateAppearance(values));
  });
  document.querySelector('#reset-appearance').addEventListener('click', () => { void save(defaultAppearance); });
  document.querySelector('#export-appearance').addEventListener('click', () => {
    downloadJson('ronova-appearance.json', { version: 1, appearance });
  });
  document.querySelector('#import-appearance').addEventListener('change', async (event) => {
    const input = event.currentTarget;
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 4096) throw new Error('File too large.');
      await save(importAppearance(await file.text()));
    } catch {
      message.textContent = 'Choose a valid RoNova appearance backup.';
    } finally {
      input.value = '';
    }
  });
  document.querySelector('#link-check').addEventListener('submit', (event) => {
    event.preventDefault();
    const address = new FormData(event.currentTarget).get('address');
    document.querySelector('#link-result').textContent = verdicts[classifyLink(address)];
  });
  const granted = document.querySelector('#granted-permissions');
  function refreshPermissions() {
    void chrome.permissions.getAll().then(({ permissions, origins }) => {
      const names = [...(permissions ?? []), ...(origins ?? [])];
      granted.textContent = names.length ? names.join(', ') : 'None';
    }).catch(() => { granted.textContent = 'Permission details unavailable.'; });
  }
  refreshPermissions();
  chrome.permissions.onAdded?.addListener(refreshPermissions);
  chrome.permissions.onRemoved?.addListener(refreshPermissions);

  chrome.storage.local.get(key).then((data) => {
    if (data[key]) apply(validateAppearance(data[key]));
  }).catch(() => { message.textContent = 'Could not load saved appearance.'; });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[key]) return;
    try { apply(changes[key].newValue ? validateAppearance(changes[key].newValue) : defaultAppearance); }
    catch { message.textContent = 'Saved appearance is invalid.'; }
  });
}
