'use client';

import { useEffect, useState, type FormEvent } from 'react';
import OrganizationPanel from './organization-panel';
import ProfilesPanel from './profiles-panel';
import TemplatesPanel from './templates-panel';
import LibraryPanel, { downloadJson } from './library-panel';
import type { Workspace } from '../../../packages/shared/workspace';

type Plan = { pro: boolean; linked: boolean; validUntil: number | null };
type Revision = { version: number; data: Workspace };

async function request<T>(operation: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch('/api/ronova/' + operation, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(result?.error ?? 'Request failed.');
  return result;
}

export default function WorkspacePage({ mode, signInFailed }: { mode: "demo" | "oidc" | "disabled"; signInFailed: boolean }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [current, setCurrent] = useState<Revision>({ version: 0, data: { notes: '' } });
  const [notes, setNotes] = useState('');
  const [history, setHistory] = useState<Revision[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(signInFailed ? 'Sign-in did not complete.' : '');
  const [token, setToken] = useState('');
  const [code, setCode] = useState('');
  const [syncToken, setSyncToken] = useState('');

  function show(revision: Revision) {
    setCurrent(revision);
    setNotes(revision.data.notes);
  }

  useEffect(() => {
    let cancelled = false;
    async function initialize() {
      try {
        const next = await request<Plan>('entitlements');
        const workspace = next.pro ? await request<Revision>('workspace') : null;
        if (cancelled) return;
        setPlan(next);
        if (workspace) show(workspace);
      } catch {
        // A signed-out visitor can still access the demo sign-in form.
      }
    }
    void initialize();
    return () => { cancelled = true; };
  }, []);

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try { await action(); return true; }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Request failed.'); return false; }
    finally { setBusy(false); }
  }

  async function refreshPlan() {
    const next = await request<Plan>('entitlements');
    setPlan(next);
    if (next.pro) show(await request<Revision>('workspace'));
  }

  function signIn(event: FormEvent) {
    event.preventDefault();
    void perform(async () => {
      await request('login', 'POST', { token });
      setToken('');
      await refreshPlan();
    });
  }

  function clearSession() {
    setPlan(null);
    show({ version: 0, data: { notes: '' } });
    setHistory([]);
    setCode('');
    setSyncToken('');
  }

  function link(event: FormEvent) {
    event.preventDefault();
    void perform(async () => {
      await request('link', 'POST', { code });
      setCode('');
      await refreshPlan();
    });
  }

  function save(event: FormEvent) {
    event.preventDefault();
    void perform(async () => {
      show(await request<Revision>('sync', 'POST', { baseVersion: current.version,
        data: { ...current.data, notes } }));
      setHistory([]);
      setMessage('Workspace saved.');
    });
  }

  async function exportData() {
    downloadJson('ronova-account.json', await request<unknown>('export', 'POST'));
  }

  return <main className="shell">
    <aside className="sidebar">
      <a className="wordmark" href="/">RoNova</a>
      <nav aria-label="Workspace sections">
        <a href="#workspace">Workspace</a>
        <a href="#account">Account</a>
        <a href="/about">About RoNova</a>
        <a href="/privacy">Privacy</a>
        {plan?.pro && <><a href="#organize">Organize</a><a href="#templates">Private templates</a><a href="#history">Revision history</a></>}
      </nav>
      {mode === "demo" && <p className="muted">Local demo · Simulated Patronite</p>}
    </aside>
    <div className="content">
      <header className="heading" id="workspace">
        <div><p className="muted">Private workspace</p><h1>Your workspace</h1></div>
        {plan && <span className="plan">{plan.pro ? 'Pro' : 'Free'}</span>}
      </header>
      {!plan ? <section className="panel" id="account">
        {mode === "oidc" ? <><h2>Sign in</h2><a href="/api/identity/start">Continue with your identity provider</a></>
        : mode === "disabled" ? <><h2>Sign-in unavailable</h2><p>This workspace is awaiting server configuration.</p></> : <>
        <h2>Open a demo session</h2>
        <p>Paste the temporary token from the local RoNova API process.</p>
        <form onSubmit={signIn}>
          <label>Demo token<input required type="password" autoComplete="off" value={token}
            onChange={(event) => setToken(event.target.value)} /></label>
          <button disabled={busy}>Sign in</button>
        </form></>}
      </section> : <>
        {plan.pro && <section className="panel">
          <h2>Workspace note</h2>
          <p>Revision {current.version}</p>
          <form onSubmit={save}>
            <label>Private note<textarea id="workspace-note" value={notes} maxLength={10000} rows={8}
              onChange={(event) => setNotes(event.target.value)} /></label>
            <div className="actions">
              <button disabled={busy || notes === current.data.notes}>Save note</button>
              <button type="button" className="secondary" disabled={busy} onClick={() => {
                if (notes !== current.data.notes && !confirm('Discard unsaved edits and reload?')) return;
                void perform(refreshPlan);
              }}>Reload</button>
            </div>
          </form>
        </section>}
        {plan.pro && <LibraryPanel games={current.data.games ?? []} filters={current.data.filters ?? []} busy={busy} onSave={(games) =>
          perform(async () => {
            show(await request<Revision>('sync', 'POST', { baseVersion: current.version,
              data: { ...current.data, games, notes } }));
            setHistory([]);
            setMessage('Library saved to workspace.');
          })} onFilters={(filters) => perform(async () => {
            show(await request<Revision>('sync', 'POST', { baseVersion: current.version,
              data: { ...current.data, filters, notes } }));
            setHistory([]);
            setMessage('Library filter presets saved.');
          })} />}
        {plan.pro && <OrganizationPanel data={current.data} busy={busy} onSave={(changes) =>
          perform(async () => {
            show(await request<Revision>('sync', 'POST', { baseVersion: current.version,
              data: { ...current.data, ...changes, notes } }));
            setHistory([]);
            setMessage('Organization changes saved.');
          })} />}
        {plan.pro && <TemplatesPanel templates={current.data.templates ?? []} busy={busy} onSave={(templates) =>
          perform(async () => {
            show(await request<Revision>('sync', 'POST', { baseVersion: current.version,
              data: { ...current.data, templates, notes } }));
            setHistory([]);
            setMessage('Templates saved to workspace.');
          })} onUse={(body) => {
            const next = [notes, body].filter(Boolean).join('\n\n');
            if (next.length > 10_000) {
              setMessage('The note would exceed its length limit.');
              return;
            }
            setNotes(next);
            document.querySelector<HTMLTextAreaElement>('#workspace-note')?.focus();
          }} />}
        {plan.pro && <ProfilesPanel profiles={current.data.profiles ?? []} busy={busy} onSave={(profiles) =>
          perform(async () => {
            show(await request<Revision>('sync', 'POST', { baseVersion: current.version,
              data: { ...current.data, profiles, notes } }));
            setHistory([]);
            setMessage('Appearance profiles saved.');
          })} />}
        <section className="panel" id="account">
          <h2>Account</h2>
          {plan.linked ? <p>{plan.pro ? `Pro active until ${new Date(plan.validUntil!).toLocaleString()}`
            : 'Patronage linked. Pro is currently inactive.'}</p> : mode === "demo" ? <form onSubmit={link}>
            <label>Simulated Patronite code<input required type="password" value={code}
              autoComplete="off" onChange={(event) => setCode(event.target.value)} /></label>
            <button disabled={busy}>Link patronage</button>
          </form> : <p>Billing is currently unavailable.</p>}
          <div className="actions">
            <button className="secondary" disabled={busy} onClick={() => void perform(exportData)}>Export account</button>
            <button className="secondary" disabled={busy} onClick={() => void perform(async () => {
              await request('logout', 'POST');
              clearSession();
            })}>Sign out</button>
            <button className="secondary" disabled={busy} onClick={() => void perform(async () => {
              await request('revoke', 'POST');
              clearSession();
            })}>Sign out all sessions</button>
            <button className="danger" disabled={busy} onClick={() => {
              if (!confirm('Permanently delete this account and its saved workspace?')) return;
              void perform(async () => { await request('delete', 'DELETE'); clearSession(); });
            }}>Delete account</button>
          </div>
          {plan.pro && <><h3>Extension connections</h3>
            <p>Create a 30-day token with access to the synced library for a single browser installation.</p>
            <div className="actions">
              <button className="secondary" disabled={busy} onClick={() => void perform(async () => {
                const { token } = await request<{ token: string }>('pair', 'POST');
                setSyncToken(token);
              })}>Create sync token</button>
              <button className="secondary" disabled={busy} onClick={() => void perform(async () => {
                await request('revokeSync', 'POST');
                setSyncToken('');
                setMessage('Extension connections revoked.');
              })}>Revoke extension connections</button>
            </div>
            {syncToken && <label>Sync token<input readOnly value={syncToken}
              onFocus={(event) => event.target.select()} autoComplete="off" /></label>}</>}
        </section>
        {plan.pro && <section className="panel" id="history">
          <h2>Revision history</h2>
          <p>RoNova keeps your last 50 revisions.</p>
          <button className="secondary" disabled={busy} onClick={() => void perform(async () => {
            const revisions = await request<Revision[]>('history');
            setHistory(revisions);
            if (!revisions.length) setMessage('No revisions yet.');
          })}>Load revisions</button>
          <ul>{history.map((revision) => <li key={revision.version}>
            <span>Revision {revision.version}</span>
            <button className="secondary" disabled={busy || revision.version === current.version} onClick={() => {
              if (notes !== current.data.notes && !confirm('Discard unsaved edits and restore this revision?')) return;
              void perform(async () => {
                show(await request<Revision>('restore', 'POST', { version: revision.version, baseVersion: current.version }));
                setHistory([]);
                setMessage('Revision restored.');
              });
            }}>Restore</button>
          </li>)}</ul>
        </section>}
      </>}
      <p className="feedback" aria-live="polite" role="status">{message}</p>
    </div>
  </main>;
}
