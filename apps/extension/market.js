export function normalizeItemLink(value) {
  if (!value) return '';
  const link = new URL(value);
  const item = /^\/catalog\/([1-9][0-9]*)(?:\/[^/]+)?\/?$/.exec(link.pathname);
  if (!item || link.protocol !== 'https:' || !['roblox.com', 'www.roblox.com'].includes(link.hostname)
      || link.username || link.password || link.port) throw new Error('Use an official Roblox catalog link.');
  return `https://www.roblox.com/catalog/${item[1]}`;
}

export function parseRobux(value, optional = false) {
  const raw = String(value).trim();
  if (optional && raw === '') return null;
  if (!/^\d{1,8}$/.test(raw)) throw new Error('Enter a whole Robux amount from 0 to 99,999,999.');
  return Number(raw);
}

export function marketSummary(items, budget) {
  const known = items.filter((item) => item.price !== null);
  const subtotal = known.reduce((amount, item) => amount + item.price, 0);
  return { subtotal, missing: items.length - known.length, remaining: budget === null ? null : budget - subtotal };
}

export function orderMarket(items, order) {
  if (order !== 'ascending' && order !== 'descending') return items;
  const direction = order === 'ascending' ? 1 : -1;
  return [...items].sort((a, b) => {
    if (a.price === null) return b.price === null ? 0 : 1;
    if (b.price === null) return -1;
    return direction * (a.price - b.price);
  });
}
