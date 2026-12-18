import { parseWorkspace } from '../../packages/shared/workspace.ts';

export function canonicalLibrary(games) {
  const clean = parseWorkspace({ notes: '', games: games.map((game) => ({
    ...game, collection: game.collection ?? '', createdAt: game.createdAt ?? '1970-01-01T00:00:00.000Z',
  })) });
  return clean.games;
}

export function syncDecision({ local, remote, baseline, localEmpty, remoteEmpty }) {
  if (local === remote) return 'equal';
  if (baseline === null) {
    if (localEmpty) return 'pull';
    if (remoteEmpty) return 'push';
    return 'conflict';
  }
  if (local === baseline) return 'pull';
  if (remote === baseline) return 'push';
  return 'conflict';
}
