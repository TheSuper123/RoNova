const sections = ['library', 'discover', 'planner', 'lens', 'radar', 'creator', 'market', 'appearance', 'shield', 'help'];

export function activeSection(hash, discoverEnabled) {
  const name = hash.slice(1);
  return sections.includes(name) && (name !== 'discover' || discoverEnabled) ? name : 'library';
}

export function initNavigation() {
  const links = [...document.querySelectorAll('nav a[href^="#"]')];
  const label = document.querySelector('#workspace-title');
  let previous;

  function render() {
    const candidate = activeSection(location.hash, true);
    const active = links.find((link) => link.hash === '#' + candidate)?.hidden ? 'library' : candidate;
    for (const link of links) {
      if (link.hash === '#' + active) {
        link.setAttribute('aria-current', 'page');
        label.textContent = link.textContent;
      } else link.removeAttribute('aria-current');
    }
    for (const section of document.querySelectorAll('[data-workspace-page]')) {
      section.hidden = section.dataset.workspacePage !== active;
    }
    if (previous !== active) {
      previous = active;
      document.dispatchEvent(new CustomEvent('ronova-section', { detail: active }));
    }
  }

  window.addEventListener('hashchange', render);
  document.addEventListener('ronova-language', render);
  document.addEventListener('ronova-modules', render);
  render();
}
