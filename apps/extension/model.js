export function normalizeGameLink(value) {
  let link;
  try {
    link = new URL(value);
  } catch {
    throw new Error('Enter a valid Roblox game link.');
  }
  const game = /^\/games\/([1-9][0-9]*)(?:\/[^/]+)?\/?$/.exec(link.pathname);
  if (!game || link.protocol !== 'https:' || !['www.roblox.com', 'roblox.com'].includes(link.hostname)
    || link.username || link.password || link.port) {
    throw new Error('Enter an HTTPS game link from roblox.com.');
  }
  return `https://www.roblox.com/games/${game[1]}`;
}

export function gameFields(form) {
  const title = String(form.get('title') ?? '').trim();
  const url = String(form.get('url') ?? '');
  const rawTags = String(form.get('tags') ?? '').trim();
  const note = String(form.get('note') ?? '').trim();
  if (!title || title.length > 120 || url.length > 2048 || rawTags.length > 160 || note.length > 1000) {
    throw new Error('Check the title and field lengths.');
  }
  const tags = [...new Set(rawTags.split(',').map((tag) => tag.trim()).filter(Boolean))];
  return { title, url: normalizeGameLink(url), tags, note };
}

export function filterGames(games, query) {
  const term = query.trim().toLowerCase();
  return games.filter((game) =>
    [game.title, ...game.tags, game.note].some((text) => text.toLowerCase().includes(term)));
}

export const gameStatuses = ['backlog', 'today', 'return', 'finished'];
export const gameModes = ['solo', 'coop', 'competitive'];

export function passportFields(form) {
  const status = String(form.get('status') ?? 'backlog');
  const mode = String(form.get('mode') ?? '');
  const ratingText = String(form.get('rating') ?? '');
  const rating = ratingText === '' ? null : Number(ratingText);
  const genre = String(form.get('genre') ?? '').trim();
  const language = String(form.get('language') ?? '').trim();
  const collection = String(form.get('collection') ?? '').trim();
  const goal = String(form.get('goal') ?? '').trim();
  if (!gameStatuses.includes(status) || (mode !== '' && !gameModes.includes(mode)) ||
      (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) ||
      [genre, language, collection].some((value) => value.length > 60) || goal.length > 300) {
    throw new Error('Check the game details and rating.');
  }
  return {
    status, mode, rating, genre, language, collection, goal,
    favorite: form.has('favorite'), pinned: form.has('pinned'), archived: form.has('archived'),
  };
}

export function visibleGames(games, { query = '', scope = 'active', collection = '' } = {}) {
  const active = games.filter((game) =>
    (scope === 'archived' ? game.archived : !game.archived) &&
    (scope !== 'favorite' || game.favorite) &&
    (!['today', 'return'].includes(scope) || game.status === scope) &&
    (!collection || game.collection === collection));
  return filterGames(active, query).sort((left, right) => Number(!!right.pinned) - Number(!!left.pinned));
}
