import { marketSummary, normalizeItemLink, parseRobux } from './market.js';

const key = 'market.v1';
const initial = () => ({ budget: null, items: [] });

export function initMarket() {
  const form = document.querySelector('#market-form');
  const budgetForm = document.querySelector('#budget-form');
  const list = document.querySelector('#market-items');
  const overview = document.querySelector('#market-overview');
  const status = document.querySelector('#market-status');
  const format = new Intl.NumberFormat();
  let state = initial();

  function render() {
    const { subtotal, missing, remaining } = marketSummary(state.items, state.budget);
    budgetForm.elements.budget.value = state.budget ?? '';
    overview.textContent = `Known prices: ${format.format(subtotal)} Robux`
      + (missing ? ` · ${missing} without a price` : '')
      + (remaining === null ? '' : ` · ${format.format(Math.abs(remaining))} ${remaining < 0 ? 'over budget' : 'remaining'} based on known prices`);
    list.replaceChildren();
    for (const item of state.items) {
      const row = document.createElement('li');
      const title = document.createElement(item.url ? 'a' : 'strong');
      title.textContent = item.title;
      if (item.url) {
        title.href = item.url;
        title.target = '_blank';
        title.rel = 'noopener noreferrer';
      }
      const detail = document.createElement('p');
      detail.textContent = [item.label, item.price === null ? 'No price' : `${format.format(item.price)} Robux`]
        .filter(Boolean).join(' · ');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'secondary';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${item.title}`);
      remove.addEventListener('click', () => void change((current) => ({
        ...current, items: current.items.filter(({ id }) => id !== item.id),
      })));
      row.append(title, detail, remove);
      list.append(row);
    }
  }

  async function change(transition) {
    try {
      await navigator.locks.request(key, async () => {
        const stored = await chrome.storage.local.get(key);
        const next = transition(stored[key] ?? initial());
        await chrome.storage.local.set({ [key]: next });
        state = next;
      });
      status.textContent = 'Planner saved.';
      render();
      return true;
    } catch (error) {
      status.textContent = error.message || 'Could not save your planner.';
      return false;
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (await change((current) => {
      const title = String(data.get('title')).trim();
      const label = String(data.get('label')).trim();
      if (!title || title.length > 100 || label.length > 60) throw new Error('Check the title and label.');
      const item = { id: crypto.randomUUID(), title, label, url: normalizeItemLink(String(data.get('url')).trim()),
        price: parseRobux(data.get('price'), true) };
      if (current.items.length >= 100) throw new Error('Remove an item before adding another.');
      return { ...current, items: [...current.items, item] };
    })) form.reset();
  });
  budgetForm.addEventListener('submit', (event) => {
    event.preventDefault();
    void change((current) => ({ ...current, budget: parseRobux(budgetForm.elements.budget.value, true) }));
  });
  chrome.storage.local.get(key).then((data) => {
    state = data[key] ?? initial();
    render();
  }).catch(() => { status.textContent = 'Could not read the planner.'; });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[key]) return;
    state = changes[key].newValue ?? initial();
    render();
  });
}
