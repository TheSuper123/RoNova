'use client';

import { useState } from 'react';

const games = [
  { id: 'moss', title: 'Mosslight Trails', mode: 'Co-op', genre: 'Exploration', note: 'For a relaxed evening' },
  { id: 'atlas', title: 'Atlas Workshop', mode: 'Solo', genre: 'Puzzle', note: 'Try the beginner map first' },
  { id: 'pixel', title: 'Pixel Pier', mode: 'Co-op', genre: 'Puzzle', note: 'Save for the weekend' },
];

export default function Preview() {
  const [picked, setPicked] = useState(['moss', 'atlas']);
  const items = games.filter(({ id }) => picked.includes(id));

  return <section className="panel preview" aria-labelledby="preview-title">
    <h2 id="preview-title">Compare a few games</h2>
    <p>This example uses fictional games and personal notes.</p>
    <fieldset>
      <legend>Choose games to compare</legend>
      {games.map((game) => <label key={game.id}>
        <input type="checkbox" checked={picked.includes(game.id)}
          onChange={(event) => setPicked(event.target.checked ? [...picked, game.id] : picked.filter((id) => id !== game.id))} />
        {game.title}
      </label>)}
    </fieldset>
    {items.length > 1 ? <div className="preview-table">
      <table>
        <caption>Selected games</caption>
        <thead><tr><th scope="col">Criterion</th>{items.map((game) => <th scope="col" key={game.id}>{game.title}</th>)}</tr></thead>
        <tbody>
          <tr><th scope="row">Mode</th>{items.map((game) => <td key={game.id}>{game.mode}</td>)}</tr>
          <tr><th scope="row">Genre</th>{items.map((game) => <td key={game.id}>{game.genre}</td>)}</tr>
          <tr><th scope="row">Your note</th>{items.map((game) => <td key={game.id}>{game.note}</td>)}</tr>
        </tbody>
      </table>
    </div> : <p role="status">Choose at least two games.</p>}
  </section>;
}
