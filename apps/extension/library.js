import { initDiscover } from './discover-ui.js';
import { gameFields, passportFields, visibleGames } from './model.js';

const key = 'library.v1';
const form = document.querySelector('#game-form');
const submit = document.querySelector('#save');
const cancel = document.querySelector('#cancel');
const query = document.querySelector('#query');
const scope = document.querySelector('#scope');
const collection = document.querySelector('#collection');
const list = document.querySelector('#games');
const empty = document.querySelector('#empty');
const status = document.querySelector('#status');
let games = [];
let editing = null;
const renderDiscover = initDiscover(() => games);

async function load() {
  const data = await chrome.storage.local.get(key);
  return data[key] ?? [];
}

function resetForm() {
  editing = null;
  form.reset();
  submit.textContent = 'Save game';
  cancel.hidden = true;
}

function edit(game) {
  editing = game.id;
  form.elements.namedItem('title').value = game.title;
  form.elements.namedItem('url').value = game.url;
  form.elements.namedItem('tags').value = game.tags.join(', ');
  form.elements.namedItem('note').value = game.note;
  for (const name of ['genre', 'language', 'mode', 'collection', 'goal', 'rating', 'status']) {
    form.elements.namedItem(name).value = game[name] ?? (name === 'status' ? 'backlog' : '');
  }
  for (const name of ['favorite', 'pinned', 'archived']) {
    form.elements.namedItem(name).checked = Boolean(game[name]);
  }
  submit.textContent = 'Save changes';
  cancel.hidden = false;
  form.elements.namedItem('title').focus();
}

function button(label, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'secondary';
  element.textContent = label;
  element.addEventListener('click', action);
  return element;
}

function render() {
  renderDiscover();
  const selected = collection.value;
  const collections = [...new Set(games.map((game) => game.collection).filter(Boolean))].sort();
  collection.replaceChildren(new Option('All collections', ''),
    ...collections.map((name) => new Option(name, name)));
  collection.value = collections.includes(selected) ? selected : '';
  const visible = visibleGames(games, { query: query.value, scope: scope.value, collection: collection.value });
  list.replaceChildren();
  empty.hidden = visible.length > 0;
  empty.textContent = games.length ? 'No games match this search.' : 'No saved games yet.';
  for (const game of visible) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = game.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = game.title;
    item.append(link);
    for (const detail of [
      [game.collection, game.genre, game.language, game.rating && `${game.rating}/5`].filter(Boolean).join(' · '),
      game.tags.join(' · '), game.goal, game.note,
    ].filter(Boolean)) {
      const paragraph = document.createElement('p');
      paragraph.textContent = detail;
      item.append(paragraph);
    }
    const actions = document.createElement('div');
    actions.className = 'actions';
    actions.append(button('Edit', () => edit(game)), button('Remove', async () => {
      if (!confirm(`Remove “${game.title}” from this library?`)) return;
      await update((current) => current.filter(({ id }) => id !== game.id), 'Game removed.');
      if (editing === game.id) resetForm();
    }));
    item.append(actions);
    list.append(item);
  }
}

async function update(transform, success) {
  try {
    await navigator.locks.request(key, async () => {
      const next = transform(await load());
      await chrome.storage.local.set({ [key]: next });
      games = next;
    });
    render();
    status.textContent = success;
    return true;
  } catch (error) {
    status.textContent = error.message || 'The library could not be updated.';
    return false;
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = editing;
  const fields = new FormData(form);
  submit.disabled = true;
  try {
    const saved = await update((current) => {
      const game = { ...gameFields(fields), ...passportFields(fields) };
      if (current.some((entry) => entry.url === game.url && entry.id !== id)) {
        throw new Error('This game is already saved.');
      }
      if (!id) return [{ ...game, id: crypto.randomUUID(), createdAt: new Date().toISOString() }, ...current];
      if (!current.some((entry) => entry.id === id)) throw new Error('This game was removed.');
      return current.map((entry) => entry.id === id ? { ...entry, ...game } : entry);
    }, 'Game saved.');
    if (saved && editing === id) resetForm();
  } finally {
    submit.disabled = false;
  }
});
cancel.addEventListener('click', resetForm);
query.addEventListener('input', render);
scope.addEventListener('change', render);
collection.addEventListener('change', render);
document.querySelector('#export').addEventListener('click', async () => {
  try {
    const blob = new Blob([JSON.stringify({ version: 1, games: await load() }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'ronova-library.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    status.textContent = 'The library could not be exported.';
  }
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes[key]) return;
  games = changes[key].newValue ?? [];
  render();
});
try {
  games = await load();
  render();
} catch {
  status.textContent = 'The library could not be loaded.';
}
