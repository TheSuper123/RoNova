export type SavedGame = {
  id: string;
  title: string;
  url: string;
  tags: string[];
  note: string;
  collection: string;
};

export type Workspace = {
  notes: string;
  games?: SavedGame[];
  templates?: { id: string; title: string; body: string }[];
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
    return {
      id: game.id, title: game.title, url: game.url, tags: game.tags,
      note: game.note, collection: game.collection,
    };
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

export function parseWorkspace(value: unknown): Workspace {
  if (!record(value) || !text(value.notes, 10_000)) throw new Error('Invalid workspace');
  const output: Workspace = { notes: value.notes };
  if (value.games !== undefined) output.games = games(value.games);
  if (value.templates !== undefined) output.templates = templates(value.templates);
  return output;
}
