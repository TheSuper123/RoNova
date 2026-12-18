'use client';

import { useState, type FormEvent } from 'react';
import { assignCollection, type Workspace } from '../../../packages/shared/workspace';

type Extras = Pick<Workspace, 'games' | 'comparisons' | 'collectionRules'>;

export default function OrganizationPanel({ data, busy, onSave }: {
  data: Workspace;
  busy: boolean;
  onSave: (changes: Extras) => Promise<boolean>;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('');
  const [collection, setCollection] = useState('');
  const games = data.games ?? [];
  const comparisons = data.comparisons ?? [];
  const rules = data.collectionRules ?? [];
  const selected = picked.map((id) => games.find((game) => game.id === id)).filter((game) => game !== undefined);

  async function saveComparison(event: FormEvent) {
    event.preventDefault();
    if (selected.length < 2 || !title.trim()) return;
    if (await onSave({ comparisons: [...comparisons, {
      id: crypto.randomUUID(), title: title.trim(), gameIds: selected.map(({ id }) => id),
    }] })) setTitle('');
  }

  async function saveRule(event: FormEvent) {
    event.preventDefault();
    if (!tag.trim() || !collection.trim()) return;
    if (await onSave({ collectionRules: [...rules, {
      id: crypto.randomUUID(), tag: tag.trim(), collection: collection.trim(),
    }] })) { setTag(''); setCollection(''); }
  }

  return <section className="panel" id="organize">
    <h2>Organize your workspace</h2>
    <h3>Saved comparisons</h3>
    <form onSubmit={saveComparison}>
      <fieldset className="comparison-picker">
        <legend>Pick two to four games</legend>
        {games.filter(({ archived }) => !archived).map((game) => <label className="checkbox" key={game.id}>
          <input type="checkbox" checked={picked.includes(game.id)}
            disabled={!picked.includes(game.id) && picked.length >= 4}
            onChange={(event) => setPicked(event.target.checked ? [...picked, game.id] : picked.filter((id) => id !== game.id))} />
          {game.title}
        </label>)}
      </fieldset>
      <label>Comparison name<input required value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} /></label>
      <button disabled={busy || selected.length < 2 || comparisons.length >= 30}>Save comparison</button>
    </form>
    {selected.length >= 2 && <div className="preview-table"><table>
      <caption>Selected games</caption>
      <thead><tr><th scope="col">Criterion</th>{selected.map((game) => <th scope="col" key={game.id}>{game.title}</th>)}</tr></thead>
      <tbody>{([['Genre', 'genre'], ['Mode', 'mode'], ['Your rating', 'rating'], ['Personal goal', 'goal']] as const)
        .map(([label, key]) => <tr key={key}><th scope="row">{label}</th>
          {selected.map((game) => <td key={game.id}>{game[key] || 'Unknown'}</td>)}</tr>)}</tbody>
    </table></div>}
    <ul className="template-list">{comparisons.map((item) => <li key={item.id}>
      <strong>{item.title}</strong>
      <div className="actions">
        <button className="secondary" onClick={() => setPicked(item.gameIds.filter((id) =>
          games.some((game) => game.id === id && !game.archived)))}>View comparison</button>
        <button className="secondary" disabled={busy} onClick={() =>
          void onSave({ comparisons: comparisons.filter(({ id }) => id !== item.id) })}>Remove comparison</button>
      </div>
    </li>)}</ul>
    <h3>Collection rules</h3>
    <p>Assign a collection to active games with a matching tag. A rule only runs when you apply it.</p>
    <form onSubmit={saveRule}>
      <div className="profile-fields">
        <label>Matching tag<input value={tag} required maxLength={60} onChange={(event) => setTag(event.target.value)} /></label>
        <label>Target collection<input value={collection} required maxLength={60}
          onChange={(event) => setCollection(event.target.value)} /></label>
      </div>
      <button disabled={busy || rules.length >= 20}>Save collection rule</button>
    </form>
    <ul className="template-list">{rules.map((rule) => {
      const updated = assignCollection(games, rule);
      const changes = updated.filter((entry, index) => entry.collection !== games[index].collection).length;
      return <li key={rule.id}>
        <strong>{rule.tag} → {rule.collection}</strong>
        <div className="actions">
          <button className="secondary" disabled={busy || !changes} onClick={() => {
            if (confirm(`Update the collection of ${changes} games?`)) void onSave({ games: updated });
          }}>Apply rule ({changes})</button>
          <button className="secondary" disabled={busy} onClick={() =>
            void onSave({ collectionRules: rules.filter(({ id }) => id !== rule.id) })}>Remove rule</button>
        </div>
      </li>;
    })}</ul>
  </section>;
}
