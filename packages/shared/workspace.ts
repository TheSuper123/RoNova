import { validateAppearance, type Appearance } from './appearance.ts';

export type SavedGame = {
  id: string;
  title: string;
  url: string;
  tags: string[];
  note: string;
  collection: string;
  createdAt?: string;
  status?: string;
  mode?: string;
  genre?: string;
  language?: string;
  goal?: string;
  rating?: number | null;
  pinned?: boolean;
  favorite?: boolean;
  archived?: boolean;
};

export type LibraryFilter = { query: string; collection: string; mode: string; includeArchive: boolean };

export function filterWorkspaceGames(games: SavedGame[], filter: LibraryFilter) {
  const clean = (value: string) => value.trim().toLowerCase();
  const search = clean(filter.query);
  return games.filter((game) =>
    (filter.includeArchive || !game.archived) &&
    (!filter.collection || clean(game.collection) === clean(filter.collection)) &&
    (!filter.mode || game.mode === filter.mode) &&
    (!search || [game.title, game.collection, ...game.tags].some((field) => clean(field).includes(search))));
}

export type Workspace = {
  notes: string;
  games?: SavedGame[];
  templates?: { id: string; title: string; body: string }[];
  profiles?: { id: string; title: string; appearance: Appearance }[];
  comparisons?: { id: string; title: string; gameIds: string[] }[];
  collectionRules?: { id: string; tag: string; collection: string }[];
  filters?: ({ id: string; title: string } & LibraryFilter)[];
};

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown, limit: number): value is string =>
  typeof value === 'string' && value.length <= limit;
const identifier = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value);

function games(value: unknown): SavedGame[] {
  if (!Array.isArray(value) || value.length > 200) throw new Error('Invalid games');
  const ids = new Set<string>();
  const urls = new Set<string>();
  return value.map((game) => {
    if (!record(game) || !identifier(game.id) || ids.has(game.id)
      || !text(game.url, 100) || !/^https:\/\/www\.roblox\.com\/games\/[1-9][0-9]*$/.test(game.url)
      || urls.has(game.url) || !text(game.title, 120) || !game.title.trim()
      || !Array.isArray(game.tags) || game.tags.length > 25
      || !game.tags.every((tag) => text(tag, 60)) || !text(game.note, 1000)
      || !text(game.collection, 60)) throw new Error('Invalid game');
    ids.add(game.id);
    urls.add(game.url);
    const result: SavedGame = {
      id: game.id, title: game.title, url: game.url, tags: game.tags,
      note: game.note, collection: game.collection,
    };
    for (const [field, limit] of [['genre', 60], ['language', 60], ['goal', 300]] as const) {
      const value = game[field];
      if (value !== undefined) {
        if (!text(value, limit)) throw new Error('Invalid Passport field');
        result[field] = value;
      }
    }
    const { status, mode, rating, createdAt } = game;
    if (status !== undefined) {
      if (!text(status, 20) || !['backlog', 'today', 'return', 'finished'].includes(status)) throw new Error('Invalid status');
      result.status = status;
    }
    if (mode !== undefined) {
      if (!text(mode, 20) || !['', 'solo', 'coop', 'competitive'].includes(mode)) throw new Error('Invalid mode');
      result.mode = mode;
    }
    if (rating !== undefined) {
      if (rating !== null && (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5)) {
        throw new Error('Invalid rating');
      }
      result.rating = rating;
    }
    if (createdAt !== undefined) {
      if (!text(createdAt, 30) || !Number.isFinite(Date.parse(createdAt))) throw new Error('Invalid creation date');
      result.createdAt = new Date(createdAt).toISOString();
    }
    for (const flag of ['pinned', 'favorite', 'archived'] as const) {
      const value = game[flag];
      if (value !== undefined) {
        if (typeof value !== 'boolean') throw new Error('Invalid game flag');
        result[flag] = value;
      }
    }
    return result;
  });
}

function templates(value: unknown): NonNullable<Workspace['templates']> {
  if (!Array.isArray(value) || value.length > 50) throw new Error('Invalid templates');
  const ids = new Set<string>();
  return value.map((template) => {
    if (!record(template) || !identifier(template.id) || ids.has(template.id)
      || !text(template.title, 100) || !template.title.trim() || !text(template.body, 2000)) {
      throw new Error('Invalid template');
    }
    ids.add(template.id);
    return { id: template.id, title: template.title, body: template.body };
  });
}

function profiles(value: unknown): NonNullable<Workspace['profiles']> {
  if (!Array.isArray(value) || value.length > 10) throw new Error('Invalid appearance profiles');
  const ids = new Set<string>();
  return value.map((profile) => {
    if (!record(profile) || !identifier(profile.id) || ids.has(profile.id)
      || !text(profile.title, 100) || !profile.title.trim()) throw new Error('Invalid appearance profile');
    ids.add(profile.id);
    return { id: profile.id, title: profile.title, appearance: validateAppearance(profile.appearance) };
  });
}

function comparisons(value: unknown): NonNullable<Workspace['comparisons']> {
  if (!Array.isArray(value) || value.length > 30) throw new Error('Invalid comparisons');
  const ids = new Set<string>();
  return value.map((entry) => {
    if (!record(entry) || !identifier(entry.id) || ids.has(entry.id)
      || !text(entry.title, 100) || !entry.title.trim() || !Array.isArray(entry.gameIds)
      || entry.gameIds.length < 2 || entry.gameIds.length > 4 || !entry.gameIds.every(identifier)
      || new Set(entry.gameIds).size !== entry.gameIds.length) throw new Error('Invalid comparison');
    ids.add(entry.id);
    return { id: entry.id, title: entry.title, gameIds: entry.gameIds };
  });
}

function collectionRules(value: unknown): NonNullable<Workspace['collectionRules']> {
  if (!Array.isArray(value) || value.length > 20) throw new Error('Invalid collection rules');
  const ids = new Set<string>();
  return value.map((entry) => {
    if (!record(entry) || !identifier(entry.id) || ids.has(entry.id)
      || !text(entry.tag, 60) || !entry.tag.trim() || !text(entry.collection, 60) || !entry.collection.trim()) {
      throw new Error('Invalid collection rule');
    }
    ids.add(entry.id);
    return { id: entry.id, tag: entry.tag.trim(), collection: entry.collection.trim() };
  });
}

export function assignCollection(games: SavedGame[], rule: { tag: string; collection: string }) {
  const match = rule.tag.trim().toLowerCase();
  const collection = rule.collection.trim();
  if (!match || !collection || match.length > 60 || collection.length > 60) throw new Error('Invalid collection rule');
  return games.map((game) => !game.archived && game.tags.some((tag) => tag.trim().toLowerCase() === match)
    ? { ...game, collection } : game);
}

function filters(value: unknown): NonNullable<Workspace['filters']> {
  if (!Array.isArray(value) || value.length > 30) throw new Error('Invalid library filters');
  const ids = new Set<string>();
  return value.map((entry) => {
    if (!record(entry) || !identifier(entry.id) || ids.has(entry.id)
      || !text(entry.title, 100) || !entry.title.trim() || !text(entry.query, 160)
      || !text(entry.collection, 60) || !text(entry.mode, 20)
      || !['', 'solo', 'coop', 'competitive'].includes(entry.mode) || typeof entry.includeArchive !== 'boolean') {
      throw new Error('Invalid library filter');
    }
    ids.add(entry.id);
    return { id: entry.id, title: entry.title, query: entry.query, collection: entry.collection,
      mode: entry.mode, includeArchive: entry.includeArchive };
  });
}

export function parseWorkspace(value: unknown): Workspace {
  if (!record(value) || !text(value.notes, 10_000)) throw new Error('Invalid workspace');
  const output: Workspace = { notes: value.notes };
  if (value.games !== undefined) output.games = games(value.games);
  if (value.templates !== undefined) output.templates = templates(value.templates);
  if (value.profiles !== undefined) output.profiles = profiles(value.profiles);
  if (value.comparisons !== undefined) output.comparisons = comparisons(value.comparisons);
  if (value.collectionRules !== undefined) output.collectionRules = collectionRules(value.collectionRules);
  if (value.filters !== undefined) output.filters = filters(value.filters);
  return output;
}

export function readLibraryTransfer(raw: string): SavedGame[] {
  const bundle: unknown = JSON.parse(raw);
  if (!record(bundle) || bundle.version !== 1 || !Array.isArray(bundle.games)) {
    throw new Error('Unsupported library backup.');
  }
  return games(bundle.games.map((game) =>
    record(game) && game.collection === undefined ? { ...game, collection: '' } : game));
}

export function libraryTransfer(games: SavedGame[]) {
  // Early server revisions had no creation date. Use the export time for those entries.
  const exportedAt = new Date().toISOString();
  return { version: 1, games: games.map((game) => ({ ...game, createdAt: game.createdAt ?? exportedAt })) };
}
