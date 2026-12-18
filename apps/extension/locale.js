import { dictionary, normalizeLocale } from '../../packages/i18n/index.js';

export const localeKey = 'locale.v1';
export const t = (value) => dictionary(document.documentElement.lang, value);

export function initLocale() {
  const selector = document.querySelector('#display-language');
  const originals = [];
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const phrase = node.data.trim();
    if (phrase && dictionary('pl', phrase) !== phrase) originals.push({ node, phrase, shape: node.data });
  }
  const attributes = [];
  for (const element of document.querySelectorAll('[placeholder], [aria-label]')) {
    for (const key of ['placeholder', 'aria-label']) {
      const phrase = element.getAttribute(key);
      if (phrase && dictionary('pl', phrase) !== phrase) attributes.push({ element, key, phrase });
    }
  }

  function apply(value) {
    const language = normalizeLocale(value);
    document.documentElement.lang = language;
    selector.value = language;
    for (const { node, phrase, shape } of originals) {
      // Preserve label whitespace and never interpolate content as HTML.
      if (node.isConnected) node.data = shape.replace(phrase, () => t(phrase));
    }
    for (const { element, key, phrase } of attributes) element.setAttribute(key, t(phrase));
    document.dispatchEvent(new Event('ronova-language'));
  }

  selector.addEventListener('change', () => {
    const value = selector.value;
    void chrome.storage.local.set({ [localeKey]: value }).then(() => apply(value)).catch(() => {
      selector.value = document.documentElement.lang;
    });
  });
  chrome.storage.local.get(localeKey).then((value) => apply(value[localeKey] ?? navigator.language))
    .catch(() => apply(navigator.language));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[localeKey]) apply(changes[localeKey].newValue ?? navigator.language);
  });
}
