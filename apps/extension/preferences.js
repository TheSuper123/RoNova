export { defaultAppearance, importAppearance, validateAppearance } from '../../packages/shared/appearance.ts';

export function classifyLink(value) {
  let link;
  try { link = new URL(value); } catch { return 'invalid'; }
  if (link.protocol !== 'https:' || link.username || link.password || link.port) return 'unsafe';
  const official = ['roblox.com', 'www.roblox.com', 'create.roblox.com', 'en.help.roblox.com'];
  if (official.includes(link.hostname)) return 'official';
  if (/roblox|robl0x|xn--/i.test(link.hostname)) return 'similar';
  return 'external';
}
