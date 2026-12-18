export const emptyPlanner = () => ({ active: null, journal: [] });

export function elapsed(session, now) {
  return session.accumulated + (session.startedAt === null ? 0 : Math.max(0, now - session.startedAt));
}

export function beginSession(state, input, now) {
  const title = input.title.trim();
  const goal = input.goal.trim();
  if (state.active) throw new Error('Finish the current session first.');
  if (!title || title.length > 120 || goal.length > 300 || !Number.isInteger(input.minutes)
    || input.minutes < 1 || input.minutes > 240) throw new Error('Enter a title and 1 to 240 minutes.');
  return { ...state, active: { title, goal, target: input.minutes * 60_000, beganAt: now,
    startedAt: now, accumulated: 0 } };
}

export function togglePause(state, now) {
  const active = state.active;
  if (!active) return state;
  return { ...state, active: { ...active, startedAt: active.startedAt === null ? now : null,
    accumulated: elapsed(active, now) } };
}

export function finishSession(state, now) {
  const active = state.active;
  if (!active) return state;
  return {
    active: null,
    journal: [{ title: active.title, note: active.goal, date: now, elapsed: elapsed(active, now) },
      ...state.journal].slice(0, 100),
  };
}

export function appendJournal(state, input, now) {
  const title = input.title.trim();
  const note = input.note.trim();
  if (!title || title.length > 120 || !note || note.length > 1000) throw new Error('Enter a title and a note.');
  return { ...state, journal: [{ title, note, date: now, elapsed: null }, ...state.journal].slice(0, 100) };
}
