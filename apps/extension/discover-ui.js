import { t } from './locale.js';
import { comparisonRows, filterDiscover, rankGames } from './discover.js';

const labels = { genre: 'genre', language: 'language', mode: 'game mode' };
const preferenceKey = 'discover.v1';

export function initDiscover(readGames) {
  const form = document.querySelector('#discover-form');
  const results = document.querySelector('#discover-results');
  const comparison = document.querySelector('#comparison');
  const feedback = document.querySelector('#discover-feedback');
  const more = document.querySelector('#discover-more');
  const filterForm = document.querySelector('#discover-filters');
  const selected = new Set();
  let preferences = {};
  let enabled = false;
  let visibleLimit = 50;

  function cell(parent, tag, content, scope) {
    const element = document.createElement(tag);
    element.textContent = content;
    if (scope) element.scope = scope;
    parent.append(element);
    return element;
  }

  function renderComparison() {
    const games = readGames().filter((game) => !game.archived && selected.has(game.id));
    comparison.replaceChildren();
    if (games.length < 2) {
      comparison.textContent = t('Select two to four games to compare.');
      return;
    }
    const table = document.createElement('table');
    cell(table, 'caption', t('Comparison using your Game Passport entries'));
    const header = table.createTHead().insertRow();
    cell(header, 'th', t('Criterion'), 'col');
    for (const game of games) cell(header, 'th', game.title, 'col');
    const body = table.createTBody();
    for (const row of comparisonRows(games)) {
      const line = body.insertRow();
      cell(line, 'th', t(row.label), 'row');
      for (const value of row.values) cell(line, 'td', value ?? t('Unknown'));
    }
    comparison.append(table);
  }

  function render() {
    const games = readGames();
    const inputs = new FormData(filterForm);
    const filters = { ...Object.fromEntries(inputs), knownOnly: inputs.has('knownOnly') };
    const ranked = rankGames(filterDiscover(games, filters), enabled ? preferences : {});
    for (const id of selected) if (!games.some((game) => game.id === id && !game.archived)) selected.delete(id);
    results.replaceChildren();
    more.hidden = ranked.length <= visibleLimit;
    for (const { game, matches } of ranked.slice(0, visibleLimit)) {
      const row = document.createElement('li');
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = selected.has(game.id);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked && selected.size === 4) {
          feedback.textContent = 'Compare up to four games.';
          checkbox.checked = false;
          return;
        }
        if (checkbox.checked) selected.add(game.id);
        else selected.delete(game.id);
        feedback.textContent = '';
        renderComparison();
      });
      label.append(checkbox, document.createTextNode(game.title));
      row.append(label);
      if (enabled && Object.values(preferences).some(Boolean)) {
        cell(row, 'small', matches.length
          ? `Matches your ${matches.map((field) => labels[field]).join(', ')} preference.`
          : 'No matching preferences in your saved data.');
      }
      results.append(row);
    }
    if (!ranked.length) cell(results, 'li', t(games.length ? 'No games match this search.' : 'Save a game in your library to get started.'));
    renderComparison();
  }

  async function save(nextEnabled, nextPreferences) {
    try {
      await chrome.storage.local.set({ [preferenceKey]: { enabled: nextEnabled, preferences: nextPreferences } });
      enabled = nextEnabled;
      preferences = nextPreferences;
      feedback.textContent = t('Preferences saved.');
      render();
    } catch {
      feedback.textContent = 'Could not save your preferences.';
    }
  }

  more.addEventListener('click', () => { visibleLimit += 50; render(); });
  filterForm.addEventListener('input', () => { visibleLimit = 50; render(); });
  filterForm.addEventListener('submit', (event) => { event.preventDefault(); render(); });
  filterForm.addEventListener('reset', () => queueMicrotask(render));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const next = Object.fromEntries(Object.keys(labels).map((field) => [field, String(data.get(field) ?? '').trim()]));
    void save(data.has('recommend'), next);
  });
  document.querySelector('#clear-preferences').addEventListener('click', () => {
    form.reset();
    void save(false, {});
  });
  chrome.storage.local.get(preferenceKey).then((data) => {
    const stored = data[preferenceKey];
    if (stored) {
      preferences = stored.preferences;
      enabled = stored.enabled;
      form.elements.recommend.checked = enabled;
      for (const field of Object.keys(labels)) form.elements[field].value = preferences[field] ?? '';
    }
    if (!document.querySelector('#discover').hidden) render();
  }).catch(() => { feedback.textContent = 'Could not load preferences.'; });

  return render;
}
