'use client';

import { useState } from 'react';
import { filterWorkspaceGames, libraryTransfer, readLibraryTransfer, type LibraryFilter, type SavedGame, type Workspace } from '../../../packages/shared/workspace';

export function downloadJson(filename: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function LibraryPanel({ games, filters, busy, onSave, onFilters }: {
  games: SavedGame[];
  filters: NonNullable<Workspace['filters']>;
  busy: boolean;
  onSave: (games: SavedGame[]) => Promise<boolean>;
  onFilters: (filters: NonNullable<Workspace['filters']>) => Promise<boolean>;
}) {
  const [filter, setFilter] = useState<LibraryFilter>({ query: '', collection: '', mode: '', includeArchive: false });
  const [filterTitle, setFilterTitle] = useState('');
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const matches = filterWorkspaceGames(games, filter);
  return <section className="panel" id="library">
    <h2>Synced library</h2>
    <p>Import a RoNova library backup to save it as a new workspace revision. You can export it for another device.</p>

    <div className="profile-fields">
      <label>Find a saved game<input type="search" maxLength={160} value={filter.query}
        onChange={(event) => setFilter({ ...filter, query: event.target.value })} /></label>
      <label>Filter by collection<input maxLength={60} value={filter.collection}
        onChange={(event) => setFilter({ ...filter, collection: event.target.value })} /></label>
      <label>Filter by mode<select value={filter.mode} onChange={(event) => setFilter({ ...filter, mode: event.target.value })}>
        <option value="">Any</option><option value="solo">Solo</option><option value="coop">Co-op</option>
        <option value="competitive">Competitive</option>
      </select></label>
    </div>
    <label className="checkbox"><input type="checkbox" checked={filter.includeArchive}
      onChange={(event) => setFilter({ ...filter, includeArchive: event.target.checked })} />Include archived games</label>
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (!filterTitle.trim()) return;
      if (await onFilters([...filters, { ...filter, id: crypto.randomUUID(), title: filterTitle.trim() }])) setFilterTitle('');
    }}>
      <label>Filter preset name<input value={filterTitle} maxLength={100} required
        onChange={(event) => setFilterTitle(event.target.value)} /></label>
      <button disabled={busy || filters.length >= 30}>Save filter preset</button>
    </form>
    <ul className="template-list">{filters.map((preset) => <li key={preset.id}>
      <strong>{preset.title}</strong>
      <div className="actions">
        <button className="secondary" onClick={() => setFilter({ query: preset.query, collection: preset.collection,
          mode: preset.mode, includeArchive: preset.includeArchive })}>Load preset</button>
        <button className="secondary" disabled={busy} onClick={() =>
          void onFilters(filters.filter(({ id }) => id !== preset.id))}>Remove preset</button>
      </div>
    </li>)}</ul>
    {matches.length ? <ul>{matches.map((game) => <li key={game.id}>
      <a href={game.url} target="_blank" rel="noopener noreferrer">{game.title}</a>
      {game.collection && <span className="muted"> · {game.collection}</span>}
    </li>)}</ul> : <p>{games.length ? 'No matching games.' : 'No games saved in this workspace.'}</p>}
    <label>Import library backup<input type="file" accept=".json,application/json" disabled={busy || importing}
      onChange={async (event) => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        if (!file) return;
        setImporting(true);
        setMessage('');
        try {
          if (file.size > 200_000) throw new Error('Choose a smaller library backup.');
          const imported = readLibraryTransfer(await file.text());
          if (games.length && !confirm('Replace the synced library with this backup?')) return;
          await onSave(imported);
        } catch { setMessage('Choose a valid RoNova library backup (up to 200 games).'); }
        finally { input.value = ''; setImporting(false); }
      }} /></label>
    <button className="secondary" disabled={!games.length || busy} onClick={() =>
      downloadJson('ronova-library.json', libraryTransfer(games))}>Export library backup</button>
    <p role="status">{message}</p>
  </section>;
}
