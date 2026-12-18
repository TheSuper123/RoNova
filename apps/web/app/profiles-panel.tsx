'use client';

import { useState, type FormEvent } from 'react';
import { defaultAppearance, importAppearance, validateAppearance } from '../../../packages/shared/appearance';
import type { Workspace } from '../../../packages/shared/workspace';
import { downloadJson } from './library-panel';

type Profile = NonNullable<Workspace['profiles']>[number];

export default function ProfilesPanel({ profiles, busy, onSave }: {
  profiles: Profile[];
  busy: boolean;
  onSave: (profiles: Profile[]) => Promise<boolean>;
}) {
  const [id, setId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [appearance, setAppearance] = useState(defaultAppearance);
  const [message, setMessage] = useState('');

  function reset() {
    setId(null);
    setTitle('');
    setAppearance(defaultAppearance);
    setMessage('');
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || (id && !profiles.some((profile) => profile.id === id))) return;
    const profile = { id: id ?? crypto.randomUUID(), title: title.trim(), appearance: validateAppearance(appearance) };
    const next = id ? profiles.map((entry) => entry.id === id ? profile : entry) : [...profiles, profile];
    if (await onSave(next)) reset();
  }

  return <section className="panel" id="profiles">
    <h2>Appearance profiles</h2>
    <p>Save display settings in your workspace and export a profile for the extension.</p>
    <form onSubmit={save}>
      <label>Profile name<input required value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} /></label>
      <div className="profile-fields">
        <label>Profile theme<select value={appearance.theme} onChange={(event) =>
          setAppearance(validateAppearance({ ...appearance, theme: event.target.value }))}>
          <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
        </select></label>
        <label>Text size<select value={appearance.scale} onChange={(event) =>
          setAppearance(validateAppearance({ ...appearance, scale: event.target.value }))}>
          <option value="normal">Default</option><option value="large">Large</option><option value="largest">Extra large</option>
        </select></label>
        <label>Spacing<select value={appearance.density} onChange={(event) =>
          setAppearance(validateAppearance({ ...appearance, density: event.target.value }))}>
          <option value="comfortable">Comfortable</option><option value="compact">Compact</option>
        </select></label>
      </div>
      {([['focus', 'Focus mode'], ['contrast', 'Increase border contrast'], ['discover', 'Show Discover']] as const)
        .map(([key, text]) => <label className="checkbox" key={key}>
          <input type="checkbox" checked={appearance[key]} onChange={(event) =>
            setAppearance({ ...appearance, [key]: event.target.checked })} />{text}
        </label>)}
      <label>Import appearance settings<input type="file" accept=".json,application/json"
        onChange={async (event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          try {
            if (file.size > 4096) throw new Error('File too large');
            setAppearance(importAppearance(await file.text()));
            setMessage('Appearance settings loaded.');
          } catch { setMessage('Choose a valid RoNova appearance backup.'); }
          finally { input.value = ''; }
        }} /></label>
      <div className="actions">
        <button disabled={busy || (!id && profiles.length >= 10)}>{id ? 'Update profile' : 'Save profile'}</button>
        {id && <button className="secondary" type="button" onClick={reset}>Cancel profile edit</button>}
      </div>
      <p role="status">{message}</p>
    </form>
    <ul className="template-list">{profiles.map((profile) => <li key={profile.id}>
      <strong>{profile.title}</strong>
      <div className="actions">
        <button className="secondary" disabled={busy} onClick={() => {
          setId(profile.id); setTitle(profile.title); setAppearance(profile.appearance);
        }}>Edit profile</button>
        <button className="secondary" onClick={() =>
          downloadJson('ronova-appearance.json', { version: 1, appearance: profile.appearance })}>Export profile</button>
        <button className="secondary" disabled={busy} onClick={async () => {
          if (!confirm(`Remove “${profile.title}”?`)) return;
          if (await onSave(profiles.filter((entry) => entry.id !== profile.id)) && id === profile.id) reset();
        }}>Remove profile</button>
      </div>
    </li>)}</ul>
  </section>;
}
