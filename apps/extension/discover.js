const fields = ['genre', 'language', 'mode'];

export function rankGames(games, preferences) {
  const criteria = fields.filter((field) => preferences[field]?.trim());
  return games.filter((game) => !game.archived).map((game) => {
    const matches = criteria.filter((field) =>
      game[field]?.trim().toLowerCase() === preferences[field].trim().toLowerCase());
    return { game, matches };
  }).sort((left, right) => right.matches.length - left.matches.length
    || left.game.title.localeCompare(right.game.title));
}

export function comparisonRows(games) {
  return [
    ['Genre', 'genre'], ['Language', 'language'], ['Game mode', 'mode'],
    ['Your rating', 'rating'], ['Personal goal', 'goal'],
  ].map(([label, key]) => ({
    label, values: games.map((game) => game[key] == null || game[key] === '' ? null : String(game[key])),
  }));
}

export function filterDiscover(games, filters) {
  const clean = (value) => String(value ?? '').trim().toLowerCase();
  const term = clean(filters.query);
  return games.filter((game) => {
    if (game.archived) return false;
    if (term && ![game.title, ...(game.tags ?? []), game.note ?? ''].some((value) => clean(value).includes(term))) {
      return false;
    }
    for (const field of fields) {
      if (filters.knownOnly && !clean(game[field])) return false;
      if (clean(filters[field]) && clean(game[field]) !== clean(filters[field])) return false;
    }
    return true;
  });
}
