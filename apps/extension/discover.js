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
    label, values: games.map((game) => game[key] == null || game[key] === '' ? 'Unknown' : String(game[key])),
  }));
}
