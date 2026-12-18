import { t } from './locale.js';
import { appendJournal, beginSession, elapsed, emptyPlanner, finishSession, togglePause } from './planner.js';

const key = 'planner.v1';

function duration(ms) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function initPlanner() {
  const sessionForm = document.querySelector('#session-form');
  const journalForm = document.querySelector('#journal-form');
  const timer = document.querySelector('#session-timer');
  const pause = document.querySelector('#pause-session');
  const finish = document.querySelector('#finish-session');
  const journal = document.querySelector('#journal');
  const status = document.querySelector('#planner-status');
  const target = document.querySelector('#session-target');
  let state = emptyPlanner();

  function tick() {
    const active = state.active;
    timer.textContent = active ? `${duration(elapsed(active, Date.now()))} / ${duration(active.target)}` : t('No session running');
    target.textContent = active && elapsed(active, Date.now()) >= active.target ? t('Planned time reached.') : '';
  }

  function render() {
    pause.disabled = finish.disabled = !state.active;
    pause.textContent = state.active?.startedAt === null ? t('Resume') : t('Pause');
    sessionForm.querySelector('button').disabled = !!state.active;
    journal.replaceChildren();
    for (const entry of state.journal) {
      const row = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = entry.title;
      const date = document.createElement('p');
      date.textContent = new Date(entry.date).toLocaleString()
        + (entry.elapsed === null ? '' : ` · Planner time ${duration(entry.elapsed)}`);
      const note = document.createElement('p');
      note.textContent = entry.note;
      row.append(heading, date, note);
      journal.append(row);
    }
    tick();
  }

  async function change(transition, success) {
    try {
      await navigator.locks.request(key, async () => {
        const data = await chrome.storage.local.get(key);
        const next = transition(data[key] ?? emptyPlanner(), Date.now());
        await chrome.storage.local.set({ [key]: next });
        state = next;
      });
      status.textContent = t(success);
      render();
      return true;
    } catch (error) {
      status.textContent = error.message || 'Could not save your planner.';
      return false;
    }
  }

  sessionForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(sessionForm);
    if (await change((current, now) => beginSession(current, {
      title: String(data.get('title')), goal: String(data.get('goal')), minutes: Number(data.get('minutes')),
    }, now), 'Planner started.')) sessionForm.reset();
  });
  journalForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(journalForm);
    if (await change((current, now) => appendJournal(current, {
      title: String(data.get('title')), note: String(data.get('note')),
    }, now), 'Journal entry saved.')) journalForm.reset();
  });
  pause.addEventListener('click', () => { void change(togglePause, 'Planner updated.'); });
  finish.addEventListener('click', () => { void change(finishSession, 'Session logged.'); });
  chrome.storage.local.get(key).then((data) => {
    state = data[key] ?? emptyPlanner();
    render();
  }).catch(() => { status.textContent = 'Could not load your planner.'; });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[key]) return;
    state = changes[key].newValue ?? emptyPlanner();
    render();
  });
  document.addEventListener('ronova-language', render);
  setInterval(tick, 1000);
}
