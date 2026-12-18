import { marketSummary, normalizeItemLink, orderMarket, parseRobux } from './market.js';

const key = 'market.v1';
const initial = () => ({ budget: null, items: [] });

export function initMarket() {
  const form = document.querySelector('#market-form');
  const cancel = document.querySelector('#market-cancel');
  const order = document.querySelector('#market-order');
  let editing;
  const budgetForm = document.querySelector('#budget-form');
  const list = document.querySelector('#market-items');
  const overview = document.querySelector('#market-overview');
  const status = document.querySelector('#market-status');
  const format = new Intl.NumberFormat();
  let state = initial();

  function reset() {
    editing = undefined;
    cancel.hidden = true;
    form.querySelector('button').textContent = 'Add to planner';
    form.reset();
  }

  function edit(item) {
    editing = item.id;
    form.elements.title.value = item.title;
    form.elements.label.value = item.label;
    form.elements.url.value = item.url;
    form.elements.price.value = item.price ?? '';
    form.querySelector('button').textContent = 'Update item';
    cancel.hidden = false;
    form.elements.title.focus();
  }

  function control(label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = label;
    button.addEventListener('click', action);
    return button;
  }

  function render() {
    const { subtotal, missing, remaining } = marketSummary(state.items, state.budget);
    budgetForm.elements.budget.value = state.budget ?? '';
    overview.textContent = `Known prices: ${format.format(subtotal)} Robux`
      + (missing ? ` · ${missing} without a price` : '')
      + (remaining === null ? '' : ` · ${format.format(Math.abs(remaining))} ${remaining < 0 ? 'over budget' : 'remaining'} based on known prices`);
    list.replaceChildren();
    for (const item of orderMarket(state.items, order.value)) {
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
      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.append(control('Edit item', () => edit(item)),
        control('Set a reminder', () => {
          if (document.querySelector('.workspace-sidebar a[href="#planner"]').hidden) {
            status.textContent = 'Enable Planner in Appearance to set a reminder.';
            return;
          }
          location.hash = 'planner';
          const reminder = document.querySelector('#reminder-form');
          reminder.elements.title.value = ('Check price: ' + item.title).slice(0, 120);
          requestAnimationFrame(() => reminder.elements.when.focus());
        }),
        control('Remove item', async () => {
          if (await change((current) => ({ ...current, items: current.items.filter(({ id }) => id !== item.id) }))
            && editing === item.id) reset();
        }));
      row.append(title, detail, actions);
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

  cancel.addEventListener('click', reset);
  order.addEventListener('change', render);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const id = editing;
    if (await change((current) => {
      const title = String(data.get('title')).trim();
      const label = String(data.get('label')).trim();
      if (!title || title.length > 100 || label.length > 60) throw new Error('Check the title and label.');
      const item = { id: id ?? crypto.randomUUID(), title, label, url: normalizeItemLink(String(data.get('url')).trim()),
        price: parseRobux(data.get('price'), true) };
      if (id) {
        if (!current.items.some((entry) => entry.id === id)) throw new Error('This item was removed.');
        return { ...current, items: current.items.map((entry) => entry.id === id ? item : entry) };
      }
      if (current.items.length >= 100) throw new Error('Remove an item before adding another.');
      return { ...current, items: [...current.items, item] };
    })) reset();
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
