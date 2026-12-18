import { gameFields, passportFields } from './model.js';

export function parseLibraryBackup(raw) {
  const bundle = JSON.parse(raw);
  if (!bundle || bundle.version !== 1 || !Array.isArray(bundle.games) || bundle.games.length > 2000) {
    throw new Error('Unsupported or invalid library backup.');
  }
  const ids = new Set();
  const links = new Set();
  return bundle.games.map((game) => {
    if (!game || typeof game !== 'object' || Array.isArray(game)
      || typeof game.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(game.id) || ids.has(game.id)
      || typeof game.title !== 'string' || typeof game.url !== 'string' || typeof game.note !== 'string'
      || !Array.isArray(game.tags) || !game.tags.every((tag) => typeof tag === 'string')
      || typeof game.createdAt !== 'string' || !Number.isFinite(Date.parse(game.createdAt))) {
      throw new Error('Invalid game in library backup.');
    }
    const form = new FormData();
    for (const key of ['title', 'url', 'note']) form.set(key, game[key]);
    form.set('tags', game.tags.join(', '));
    for (const key of ['status', 'genre', 'language', 'mode', 'collection', 'goal']) {
      if (game[key] === undefined) continue;
      if (typeof game[key] !== 'string') throw new Error('Invalid Passport field.');
      form.set(key, game[key]);
    }
    for (const key of ['favorite', 'pinned', 'archived']) {
      if (game[key] !== undefined && typeof game[key] !== 'boolean') throw new Error('Invalid game flag.');
      if (game[key]) form.set(key, 'on');
    }
    if (game.rating != null) {
      if (typeof game.rating !== 'number') throw new Error('Invalid rating.');
      form.set('rating', String(game.rating));
    }
    const fields = gameFields(form);
    if (links.has(fields.url)) throw new Error('Duplicate game links in library backup.');
    ids.add(game.id);
    links.add(fields.url);
    return { id: game.id, createdAt: new Date(game.createdAt).toISOString(),
      ...fields, ...passportFields(form) };
  });
}
