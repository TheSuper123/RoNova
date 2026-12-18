import { defaultModules, modulesKey, parseModules, shownModules } from './modules.js';
import { defaultAppearance } from './preferences.js';
import { t } from './locale.js';

const names = { discover: 'Discover', planner: 'Planner', lens: 'Lens & servers',
  radar: 'Radar', creator: 'Creator', market: 'Market planner' };

export function initModules() {
  const menu = document.querySelector('.workspace-sidebar nav');
  const list = document.querySelector('#module-order');
  const safe = document.querySelector('#module-safe');
  const status = document.querySelector('#module-status');
  const appearanceLink = menu.querySelector('[href="#appearance"]');
  const links = new Map(Object.keys(names).map((id) => [id, menu.querySelector(`[href="#${id}"]`)]));
  let config = defaultModules();
  let appearance = defaultAppearance;

  function render() {
    const visible = shownModules(config, appearance);
    for (const id of config.order) {
      const link = links.get(id);
      menu.insertBefore(link, appearanceLink);
      link.hidden = !visible.includes(id);
    }
    safe.checked = config.safe;
    list.replaceChildren();
    for (let index = 0; index < config.order.length; index++) {
      const id = config.order[index];
      const row = document.createElement('li');
      const label = document.createElement('label');
      const enabled = document.createElement('input');
      enabled.type = 'checkbox';
      enabled.checked = !config.hidden.includes(id);
      enabled.addEventListener('change', () => void store({ ...config,
        hidden: enabled.checked ? config.hidden.filter((value) => value !== id) : [...config.hidden, id],
      }, id));
      label.append(enabled, document.createTextNode(t(names[id])));
      row.append(label);
      for (const [direction, wording] of [[-1, 'Move up'], [1, 'Move down']]) {
        const move = document.createElement('button');
        const target = index + direction;
        move.type = 'button';
        move.className = 'secondary';
        move.textContent = t(wording);
        move.dataset.item = id;
        move.dataset.direction = String(direction);
        move.disabled = target < 0 || target >= config.order.length;
        move.addEventListener('click', () => {
          const order = [...config.order];
          [order[index], order[target]] = [order[target], order[index]];
          void store({ ...config, order }, id, direction);
        });
        row.append(move);
      }
      list.append(row);
    }
    document.dispatchEvent(new Event('ronova-modules'));
  }

  async function store(next, focusId, direction) {
    try {
      config = parseModules(next);
      await chrome.storage.local.set({ [modulesKey]: config });
      status.textContent = t('Modules updated.');
      render();
      if (focusId && direction) {
        const buttons = [...list.querySelectorAll('button')];
        buttons.find((button) => button.dataset.item === focusId && button.dataset.direction === String(direction)
          && !button.disabled)?.focus();
      }
    } catch { status.textContent = 'Could not save module settings.'; }
  }

  safe.addEventListener('change', () => void store({ ...config, safe: safe.checked }));
  document.querySelector('#reset-modules').addEventListener('click', () => void store(defaultModules()));
  document.addEventListener('ronova-language', render);
  chrome.storage.local.get([modulesKey, 'appearance.v1']).then((data) => {
    appearance = data['appearance.v1'] ?? defaultAppearance;
    if (data[modulesKey]) config = parseModules(data[modulesKey]);
    render();
  }).catch(() => { status.textContent = 'Could not load module settings.'; });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[modulesKey]) config = changes[modulesKey].newValue ? parseModules(changes[modulesKey].newValue) : defaultModules();
    if (changes['appearance.v1']) appearance = changes['appearance.v1'].newValue ?? defaultAppearance;
    if (changes[modulesKey] || changes['appearance.v1']) render();
  });
}
