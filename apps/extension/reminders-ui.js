import { makeReminder, remindersKey } from './reminders.js';

export function initReminders() {
  const form = document.querySelector('#reminder-form');
  const list = document.querySelector('#reminders');
  const status = document.querySelector('#reminder-status');
  const toggle = document.querySelector('#notification-toggle');

  function render(entries) {
    list.replaceChildren();
    for (const item of entries.sort((a, b) => a.when - b.when)) {
      const row = document.createElement('li');
      const detail = document.createElement('p');
      detail.textContent = `${item.title} · ${new Date(item.when).toLocaleString()}`
        + (item.completedAt === null ? '' : ' · Due');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'secondary';
      remove.textContent = 'Remove';
      remove.addEventListener('click', () => void store((entries) => entries.filter(({ id }) => id !== item.id)));
      row.append(detail, remove);
      list.append(row);
    }
  }

  async function store(transition) {
    try {
      await navigator.locks.request(remindersKey, async () => {
        const saved = await chrome.storage.local.get(remindersKey);
        const next = transition(saved[remindersKey] ?? []);
        await chrome.storage.local.set({ [remindersKey]: next });
        render(next);
      });
      status.textContent = 'Reminders updated.';
      return true;
    } catch (error) {
      status.textContent = error.message || 'Could not save your reminders.';
      return false;
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (await store((entries) => {
      if (entries.length >= 30) throw new Error('Remove a reminder before adding another.');
      return [...entries, makeReminder({ id: crypto.randomUUID(), title: String(data.get('title')),
        when: new Date(String(data.get('when'))).getTime() }, Date.now())];
    })) form.reset();
  });

  async function refreshPermission() {
    try {
      const granted = await chrome.permissions.contains({ permissions: ['notifications'] });
      toggle.textContent = granted ? 'Disable desktop notifications' : 'Enable desktop notifications';
      toggle.dataset.granted = String(granted);
    } catch { status.textContent = 'Desktop notifications are unavailable.'; }
  }

  toggle.addEventListener('click', async () => {
    try {
      if (toggle.dataset.granted === 'true') await chrome.permissions.remove({ permissions: ['notifications'] });
      else await chrome.permissions.request({ permissions: ['notifications'] });
      await refreshPermission();
    } catch { status.textContent = 'Could not update notification permission.'; }
  });
  void refreshPermission();
  chrome.storage.local.get(remindersKey).then((data) => render(data[remindersKey] ?? []))
    .catch(() => { status.textContent = 'Could not load reminders.'; });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[remindersKey]) render(changes[remindersKey].newValue ?? []);
  });
}
