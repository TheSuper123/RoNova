import { initLocalData } from './local-data-ui.js';
import { initModules } from './modules-ui.js';
import { initCore } from './core-ui.js';
import { initLocale, t } from './locale.js';
import { initSync } from './sync-ui.js';
import { initNavigation } from './navigation.js';
import { initReminders } from './reminders-ui.js';
import { initLinks } from './links-ui.js';
import { initCreator } from './creator-ui.js';
import { initRadar } from './radar-ui.js';
import { initMarket } from './market-ui.js';
import { parseLibraryBackup } from './library-backup.js';
import { initPlanner } from './planner-ui.js';
import { downloadJson, initSettings } from './settings-ui.js';
import { initDiscover } from './discover-ui.js';
import { gameFields, passportFields, visibleGames } from './model.js';

initLocale();
initCore();
const key = 'library.v1';
const form = document.querySelector('#game-form');
const submit = document.querySelector('#save');
const cancel = document.querySelector('#cancel');
const query = document.querySelector('#query');
const scope = document.querySelector('#scope');
const collection = document.querySelector('#collection');
const list = document.querySelector('#games');
const empty = document.querySelector('#empty');
const more = document.querySelector('#library-more');
const status = document.querySelector('#status');
let games = [];
let editing = null;
let visibleLimit = 50;
const renderDiscover = initDiscover(() => games);
initSettings();
initNavigation();
initModules();
initLocalData();
initSync();
initPlanner();
initMarket();
initRadar();
initCreator();
initLinks();
initReminders();

async function load() {
  const data = await chrome.storage.local.get(key);
  return data[key] ?? [];
}

function resetForm() {
  editing = null;
  form.reset();
  submit.textContent = t('Save game');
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
  submit.textContent = t('Save changes');
  cancel.hidden = false;
  form.elements.namedItem('title').focus();
}

function button(label, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'secondary';
  element.textContent = t(label);
  element.addEventListener('click', action);
  return element;
}

function render() {
  if (!document.querySelector('#discover').hidden) renderDiscover();
  const selected = collection.value;
  const collections = [...new Set(games.map((game) => game.collection).filter(Boolean))].sort();
  collection.replaceChildren(new Option(t('All collections'), ''),
    ...collections.map((name) => new Option(name, name)));
  collection.value = collections.includes(selected) ? selected : '';
  const visible = visibleGames(games, { query: query.value, scope: scope.value, collection: collection.value });
  list.replaceChildren();
  empty.hidden = visible.length > 0;
  empty.textContent = t(games.length ? 'No games match this search.' : 'No saved games yet.');
  more.hidden = visible.length <= visibleLimit;
  for (const game of visible.slice(0, visibleLimit)) {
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
    status.textContent = t(success);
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
document.addEventListener('ronova-language', () => {
  submit.textContent = t(editing ? 'Save changes' : 'Save game');
  render();
});
function refreshFilter() { visibleLimit = 50; render(); }
query.addEventListener('input', refreshFilter);
scope.addEventListener('change', refreshFilter);
collection.addEventListener('change', refreshFilter);
more.addEventListener('click', () => { visibleLimit += 50; render(); });
document.addEventListener('ronova-section', (event) => {
  if (event.detail === 'discover') renderDiscover();
});
document.querySelector('#export').addEventListener('click', async () => {
  try {
    downloadJson('ronova-library.json', { version: 1, games: await load() });
  } catch {
    status.textContent = 'The library could not be exported.';
  }
});
document.querySelector('#import-library').addEventListener('change', async (event) => {
  const input = event.currentTarget;
  const file = input.files[0];
  if (!file) return;
  try {
    if (file.size > 2_500_000) throw new Error('Library backup is too large.');
    const restored = parseLibraryBackup(await file.text());
    if (!confirm(`Replace this library with ${restored.length} saved games?`)) return;
    if (await update(() => restored, 'Library restored.')) resetForm();
  } catch (error) {
    status.textContent = error.message || 'The library could not be restored.';
  } finally {
    input.value = '';
  }
});
document.querySelector('#clear-library').addEventListener('click', async () => {
  if (!confirm('Remove all games in this browser library?')) return;
  if (await update(() => [], 'Library cleared.')) resetForm();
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
