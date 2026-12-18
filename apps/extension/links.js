import { normalizeGameLink } from './model.js';
import { normalizeItemLink } from './market.js';

function officialRoblox(value) {
  const link = new URL(value);
  if (link.protocol !== 'https:' || !['roblox.com', 'www.roblox.com'].includes(link.hostname)
      || link.username || link.password || link.port) throw new Error('Use an official Roblox link.');
  return link;
}

const accessCode = (value) => typeof value === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(value);

export function normalizeServerLink(value) {
  const link = officialRoblox(value);
  const target = new URL('https://www.roblox.com');
  if (link.pathname === '/share' && link.searchParams.getAll('type').length === 1
      && link.searchParams.get('type') === 'Server' && link.searchParams.getAll('code').length === 1
      && accessCode(link.searchParams.get('code'))) {
    target.pathname = '/share';
    target.searchParams.set('type', 'Server');
    target.searchParams.set('code', link.searchParams.get('code'));
    return target.href;
  }
  if (link.searchParams.getAll('privateServerLinkCode').length === 1
      && accessCode(link.searchParams.get('privateServerLinkCode'))) {
    const game = new URL(normalizeGameLink(link.href));
    game.searchParams.set('privateServerLinkCode', link.searchParams.get('privateServerLinkCode'));
    return game.href;
  }
  throw new Error('Enter a Roblox server share link or private server game link.');
}

export function linkPassport(value) {
  const link = officialRoblox(value);
  const kind = link.pathname.startsWith('/games/') ? 'game' : 'item';
  const normalized = kind === 'game' ? normalizeGameLink(link.href) : normalizeItemLink(link.href);
  return { kind, id: normalized.split('/').at(-1), url: normalized };
}
