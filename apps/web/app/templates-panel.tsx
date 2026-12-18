'use client';

import { useState, type FormEvent } from 'react';
import type { Workspace } from '../../../packages/shared/workspace';

type Template = NonNullable<Workspace['templates']>[number];

export default function TemplatesPanel({ templates, busy, onSave, onUse }: {
  templates: Template[];
  busy: boolean;
  onSave: (templates: Template[]) => Promise<boolean>;
  onUse: (body: string) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  function reset() {
    setEditing(null);
    setTitle('');
    setBody('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    if (editing && !templates.some((entry) => entry.id === editing)) return;
    const value = { id: editing ?? crypto.randomUUID(), title: title.trim(), body };
    const next = editing ? templates.map((entry) => entry.id === editing ? value : entry) : [...templates, value];
    if (await onSave(next)) reset();
  }

  return <section className="panel" id="templates">
    <h2>Private templates</h2>
    <p>Save reusable checklists or notes with this workspace.</p>
    <form onSubmit={submit}>
      <label>Template title<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required /></label>
      <label>Template text<textarea rows={4} value={body} onChange={(event) => setBody(event.target.value)}
        maxLength={2000} required /></label>
      <div className="actions">
        <button disabled={busy || (!editing && templates.length >= 50)}>
          {editing ? 'Update template' : 'Save template'}</button>
        {editing && <button className="secondary" type="button" onClick={reset}>Cancel edit</button>}
      </div>
    </form>
    <ul className="template-list">{templates.map((entry) => <li key={entry.id}>
      <strong>{entry.title}</strong>
      <div className="actions">
        <button type="button" className="secondary" disabled={busy} onClick={() => onUse(entry.body)}>Use in note</button>
        <button type="button" className="secondary" disabled={busy} onClick={() => {
          setEditing(entry.id); setTitle(entry.title); setBody(entry.body);
        }}>Edit template</button>
        <button type="button" className="secondary" disabled={busy} onClick={async () => {
          if (!confirm(`Remove “${entry.title}”?`)) return;
          if (await onSave(templates.filter(({ id }) => id !== entry.id)) && editing === entry.id) reset();
        }}>Remove template</button>
      </div>
    </li>)}</ul>
  </section>;
}
