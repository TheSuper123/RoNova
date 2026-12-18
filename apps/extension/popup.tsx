import { useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';
import { gameFields } from './model.js';
import './style.css';

const libraryKey = 'library.v1';

function Popup() {
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const entries = new FormData(form);
    setPending(true);
    try {
      const fields = gameFields(entries);
      await navigator.locks.request(libraryKey, async () => {
        const stored = await browser.storage.local.get(libraryKey);
        const games = Array.isArray(stored[libraryKey]) ? stored[libraryKey] : [];
        if (games.some((entry) => entry.url === fields.url)) throw new Error('This game is already saved.');
        await browser.storage.local.set({
          [libraryKey]: [{ ...fields, id: crypto.randomUUID(), createdAt: new Date().toISOString() }, ...games],
        });
      });
      form.reset();
      setMessage('Game saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save your game.');
    } finally {
      setPending(false);
    }
  }

  return <>
    <h1>RoNova</h1>
    <a href="./options.html" target="_blank" rel="noopener">Open workspace</a>
    <form onSubmit={save}>
      <label>Game title<input name="title" maxLength={120} required /></label>
      <label>Roblox game link<input name="url" type="url" maxLength={2048} required /></label>
      <button disabled={pending}>Quick save</button>
    </form>
    <p role="status">{message}</p>
  </>;
}

const element = document.querySelector('#popup');
if (!element) throw new Error('Popup root missing');
createRoot(element).render(<Popup />);
