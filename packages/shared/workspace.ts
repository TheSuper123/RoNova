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

export type Workspace = {
  notes: string;
  games?: SavedGame[];
  templates?: { id: string; title: string; body: string }[];
  profiles?: { id: string; title: string; appearance: Appearance }[];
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

export function parseWorkspace(value: unknown): Workspace {
  if (!record(value) || !text(value.notes, 10_000)) throw new Error('Invalid workspace');
  const output: Workspace = { notes: value.notes };
  if (value.games !== undefined) output.games = games(value.games);
  if (value.templates !== undefined) output.templates = templates(value.templates);
  if (value.profiles !== undefined) output.profiles = profiles(value.profiles);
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
