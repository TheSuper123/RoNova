export function shortcutEntry(label, value, existing = []) {
  const title = label.trim();
  if (!title || title.length > 80 || existing.length >= 30) throw new Error('Enter a label or remove an existing shortcut.');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.href.length > 2048) {
    throw new Error('Enter an HTTPS shortcut with no credentials or custom port.');
  }
  if (existing.some((entry) => entry.url === url.href)) throw new Error('This shortcut already exists.');
  return { title, url: url.href };
}

export function diagnostics(version, locale, permissionNames) {
  return {
    version: typeof version === 'string' && /^\d+(?:\.\d+){1,3}$/.test(version) ? version : 'unknown',
    locale: locale === 'pl' ? 'pl' : 'en',
    permissions: ['alarms', 'notifications', 'storage'].filter((item) => permissionNames.includes(item)),
  };
}
