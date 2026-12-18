'use client';

import { useState } from 'react';
import { libraryTransfer, readLibraryTransfer, type SavedGame } from '../../../packages/shared/workspace';

export function downloadJson(filename: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function LibraryPanel({ games, busy, onSave }: {
  games: SavedGame[];
  busy: boolean;
  onSave: (games: SavedGame[]) => Promise<boolean>;
}) {
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const term = query.trim().toLowerCase();
  const matches = games.filter((game) =>
    [game.title, game.collection, ...game.tags].some((value) => value.toLowerCase().includes(term)));
  return <section className="panel" id="library">
    <h2>Synced library</h2>
    <p>Import a RoNova library backup to save it as a new workspace revision. You can export it for another device.</p>
    <label>Find a saved game<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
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
