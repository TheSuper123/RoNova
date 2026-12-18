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
