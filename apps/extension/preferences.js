export const defaultAppearance = Object.freeze({
  theme: 'system', scale: 'normal', density: 'comfortable', focus: false, contrast: false, discover: true,
});

export function validateAppearance(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || !['system', 'light', 'dark'].includes(value.theme)
    || !['normal', 'large', 'largest'].includes(value.scale)
    || !['comfortable', 'compact'].includes(value.density)
    || ['focus', 'contrast', 'discover'].some((key) => typeof value[key] !== 'boolean')) {
    throw new Error('Invalid appearance settings.');
  }
  return Object.fromEntries(Object.keys(defaultAppearance).map((key) => [key, value[key]]));
}

export function importAppearance(raw) {
  const bundle = JSON.parse(raw);
  if (!bundle || bundle.version !== 1) throw new Error('Unsupported settings version.');
  return validateAppearance(bundle.appearance);
}

export function classifyLink(value) {
  let link;
  try { link = new URL(value); } catch { return 'invalid'; }
  if (link.protocol !== 'https:' || link.username || link.password || link.port) return 'unsafe';
  const official = ['roblox.com', 'www.roblox.com', 'create.roblox.com', 'en.help.roblox.com'];
  if (official.includes(link.hostname)) return 'official';
  if (/roblox|robl0x|xn--/i.test(link.hostname)) return 'similar';
  return 'external';
}
