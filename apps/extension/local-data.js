const exportable = Object.freeze({
  'library.v1': 'library', 'appearance.v1': 'appearance', 'discover.v1': 'discover',
  'planner.v1': 'planner', 'reminders.v1': 'reminders', 'creator.v1': 'creator',
  'market.v1': 'market', 'radar.v1': 'radar', 'locale.v1': 'locale',
  'modules.v1': 'modules', 'shortcuts.v1': 'shortcuts',
});
export const eraseKeys = Object.freeze(['sync.v1', ...Object.keys(exportable), 'servers.v1']);

export function localDataBundle(stored, includePrivateLinks = false) {
  const values = {};
  for (const [key, name] of Object.entries(exportable)) {
    if (stored[key] != null) values[name] = stored[key];
  }
  if (includePrivateLinks && Array.isArray(stored['servers.v1'])) values.privateServerBookmarks = stored['servers.v1'];
  return { version: 1, data: values };
}
