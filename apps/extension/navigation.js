const sections = ['library', 'discover', 'planner', 'lens', 'radar', 'creator', 'market', 'appearance', 'shield', 'help'];

export function activeSection(hash, discoverEnabled) {
  const name = hash.slice(1);
  return sections.includes(name) && (name !== 'discover' || discoverEnabled) ? name : 'library';
}

export function initNavigation() {
  const links = [...document.querySelectorAll('nav a[href^="#"]')];
  const discoverLink = document.querySelector('#discover-nav');
  const label = document.querySelector('#workspace-title');

  function render() {
    const active = activeSection(location.hash, !discoverLink.hidden);
    for (const link of links) {
      if (link.hash === '#' + active) {
        link.setAttribute('aria-current', 'page');
        label.textContent = link.textContent;
      } else link.removeAttribute('aria-current');
    }
    for (const section of document.querySelectorAll('[data-workspace-page]')) {
      section.hidden = section.dataset.workspacePage !== active;
    }
  }

  window.addEventListener('hashchange', render);
  document.addEventListener('ronova-language', render);
  new MutationObserver(render).observe(discoverLink, { attributes: true, attributeFilter: ['hidden'] });
  render();
}
