export function creatorProject(input) {
  const title = input.title.trim();
  const notes = input.notes.trim();
  const tasks = input.tasks.split('\n').map((item) => item.trim()).filter(Boolean);
  if (!title || title.length > 120 || notes.length > 2000 || tasks.length > 30
    || tasks.some((task) => task.length > 160)) throw new Error('Check the title, notes and checklist lengths.');
  if (input.release) {
    const date = new Date(input.release + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.release) || !Number.isFinite(date.getTime())
      || date.toISOString().slice(0, 10) !== input.release) throw new Error('Invalid release date.');
  }
  return { title, notes, release: input.release,
    tasks: [...new Set(tasks)].map((label) => ({ label, done: false })) };
}

export function completeTask(project, label, done) {
  return { ...project, tasks: project.tasks.map((task) => task.label === label ? { ...task, done } : task) };
}

export function creatorRun(input, now) {
  const name = input.name.trim();
  const elapsed = Number(input.elapsed);
  const passed = Number(input.passed);
  const total = Number(input.total);
  if (!name || name.length > 100 || !/^\d+(?:\.\d{1,2})?$/.test(input.elapsed)
    || elapsed <= 0 || elapsed > 7200 || !/^\d+$/.test(input.passed) || !/^\d+$/.test(input.total)
    || !Number.isInteger(total) || total < 1 || total > 1000 || passed < 0 || passed > total
    || !Number.isSafeInteger(now)) throw new Error('Check the test name, counts and duration.');
  return { name, elapsed, passed, total, at: now };
}

export function compareCreatorRuns(previous, latest) {
  if (!previous || !latest || previous.name !== latest.name || previous.total !== latest.total) return null;
  return { additionalPassed: latest.passed - previous.passed,
    timeDifference: Math.round((latest.elapsed - previous.elapsed) * 100) / 100 };
}

export function parseProjects(raw) {
  const bundle = JSON.parse(raw);
  if (!bundle || bundle.version !== 1 || !Array.isArray(bundle.projects) || bundle.projects.length > 30) {
    throw new Error('Invalid project backup.');
  }
  const ids = new Set();
  return bundle.projects.map((entry) => {
    if (!entry || typeof entry.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(entry.id)
      || ids.has(entry.id) || !Array.isArray(entry.tasks)
      || !entry.tasks.every((task) => task && typeof task.label === 'string' && typeof task.done === 'boolean')) {
      throw new Error('Invalid project entry.');
    }
    const clean = creatorProject({ ...entry, tasks: entry.tasks.map(({ label }) => label).join('\n') });
    if (clean.tasks.length !== entry.tasks.length) throw new Error('Duplicate or malformed checklist items.');
    const runs = entry.runs ?? [];
    if (!Array.isArray(runs) || runs.length > 50) throw new Error('Invalid test history.');
    const validated = runs.map((run) => creatorRun({
      name: run.name, elapsed: String(run.elapsed), passed: String(run.passed), total: String(run.total),
    }, run.at));
    ids.add(entry.id);
    return { ...clean, id: entry.id, tasks: clean.tasks.map((task, index) => ({
      ...task, done: entry.tasks[index].done,
    })), runs: validated };
  });
}
