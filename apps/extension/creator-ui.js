import { completeTask, creatorProject } from './creator.js';
import { downloadJson } from './settings-ui.js';

const key = 'creator.v1';

export function initCreator() {
  const form = document.querySelector('#project-form');
  const list = document.querySelector('#projects');
  const status = document.querySelector('#creator-status');
  const cancel = document.querySelector('#cancel-project');
  let projects = [];
  let editing;

  function reset() {
    editing = undefined;
    cancel.hidden = true;
    form.reset();
    form.querySelector('button').textContent = 'Add project';
  }

  function edit(project) {
    editing = project.id;
    form.elements.title.value = project.title;
    form.elements.notes.value = project.notes;
    form.elements.release.value = project.release;
    form.elements.tasks.value = project.tasks.map(({ label }) => label).join('\n');
    cancel.hidden = false;
    form.querySelector('button').textContent = 'Save project';
    form.elements.title.focus();
  }

  async function change(transition) {
    try {
      await navigator.locks.request(key, async () => {
        const stored = await chrome.storage.local.get(key);
        const next = transition(stored[key] ?? []);
        await chrome.storage.local.set({ [key]: next });
        projects = next;
      });
      render();
      status.textContent = 'Project list saved.';
      return true;
    } catch (error) {
      status.textContent = error.message || 'Could not save your projects.';
      return false;
    }
  }

  function render() {
    list.replaceChildren();
    const sorted = [...projects].sort((a, b) => (a.release || '9999').localeCompare(b.release || '9999'));
    for (const project of sorted) {
      const row = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = project.title;
      const details = document.createElement('p');
      details.textContent = (project.release ? `Planned release: ${project.release} · ` : '')
        + `${project.tasks.filter((task) => task.done).length}/${project.tasks.length} tasks complete`;
      const notes = document.createElement('p');
      notes.textContent = project.notes;
      row.append(heading, details, notes);
      for (const task of project.tasks) {
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = task.done;
        checkbox.addEventListener('change', async () => {
          checkbox.disabled = true;
          if (!await change((current) => current.map((entry) => entry.id === project.id
            ? completeTask(entry, task.label, checkbox.checked) : entry))) {
            checkbox.checked = task.done;
            checkbox.disabled = false;
          }
        });
        label.append(checkbox, document.createTextNode(task.label));
        row.append(label);
      }
      const actions = document.createElement('div');
      actions.className = 'actions';
      for (const [label, action] of [
        ['Edit', () => edit(project)],
        ['Remove', async () => {
          if (!confirm(`Remove “${project.title}”?`)) return;
          if (await change((current) => current.filter((entry) => entry.id !== project.id))
            && editing === project.id) reset();
        }],
      ]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'secondary';
        button.textContent = label;
        button.addEventListener('click', action);
        actions.append(button);
      }
      row.append(actions);
      list.append(row);
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const id = editing;
    const fields = Object.fromEntries(new FormData(form));
    if (await change((current) => {
      const next = creatorProject(fields);
      if (!id) {
        if (current.length === 30) throw new Error('Remove a project before adding another.');
        return [...current, { ...next, id: crypto.randomUUID() }];
      }
      if (!current.some((entry) => entry.id === id)) throw new Error('This project was removed.');
      return current.map((entry) => entry.id !== id ? entry : {
        ...next, id, tasks: next.tasks.map((task) =>
          entry.tasks.find(({ label }) => label === task.label) ?? task),
      });
    })) reset();
  });
  cancel.addEventListener('click', reset);
  document.querySelector('#export-projects').addEventListener('click', () =>
    downloadJson('ronova-projects.json', { version: 1, projects }));
  chrome.storage.local.get(key).then((stored) => {
    projects = stored[key] ?? [];
    render();
  }).catch(() => { status.textContent = 'Could not load projects.'; });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[key]) return;
    projects = changes[key].newValue ?? [];
    render();
  });
}
