import { linkPassport, normalizeServerLink } from './links.js';

const key = 'servers.v1';

export function initLinks() {
  const inspect = document.querySelector('#lens-form');
  const output = document.querySelector('#lens-output');
  const form = document.querySelector('#server-form');
  const status = document.querySelector('#server-status');
  const list = document.querySelector('#server-list');

  function officialLink(title, value) {
    const anchor = document.createElement('a');
    anchor.textContent = title;
    anchor.href = value;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  }

  inspect.addEventListener('submit', (event) => {
    event.preventDefault();
    output.replaceChildren();
    try {
      const result = linkPassport(inspect.elements.address.value);
      const text = document.createElement('p');
      text.textContent = `${result.kind === 'game' ? 'Game' : 'Item'} ID ${result.id} · From the link you entered. Availability and activity are unknown.`;
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'secondary';
      copy.textContent = 'Copy public link';
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(result.url);
          copy.textContent = 'Link copied';
        } catch { copy.textContent = 'Could not copy link'; }
      });
      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.append(officialLink('Open official page', result.url), copy);
      output.append(text, actions);
    } catch { output.textContent = 'Use an official Roblox game or item link.'; }
  });

  function render(entries) {
    list.replaceChildren();
    for (const entry of entries) {
      const row = document.createElement('li');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'secondary';
      remove.textContent = 'Remove';
      remove.addEventListener('click', () => void store((current) => current.filter(({ id }) => id !== entry.id)));
      row.append(officialLink(entry.label, entry.url), ' ', remove);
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
      status.textContent = 'Server bookmarks saved on this device.';
      return true;
    } catch (error) {
      status.textContent = error.message || 'Could not save your bookmarks.';
      return false;
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (await store((current) => {
      const label = form.elements.label.value.trim();
      if (!label || label.length > 100) throw new Error('Enter a bookmark name.');
      const url = normalizeServerLink(form.elements.address.value);
      if (current.some((entry) => entry.url === url)) throw new Error('This link is already saved.');
      if (current.length >= 50) throw new Error('Remove a bookmark before adding another.');
      return [...current, { id: crypto.randomUUID(), label, url }];
    })) form.reset();
  });

  chrome.storage.local.get(key).then((saved) => render(saved[key] ?? []))
    .catch(() => { status.textContent = 'Could not load server bookmarks.'; });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[key]) render(changes[key].newValue ?? []);
  });
}
