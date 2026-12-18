import { parseMetrics, projectTrend } from './radar.js';

const key = 'radar.v1';
export function initRadar() {
  const input = document.querySelector('#radar-input');
  const scope = document.querySelector('#radar-range');
  const status = document.querySelector('#radar-status');
  const area = document.querySelector('#radar-results');
  let projects = [];

  function render() {
    area.replaceChildren();
    const now = Date.now();
    const trends = projects.map((project) => projectTrend(project, scope.value, now))
      .sort((left, right) => (right.change ?? -Infinity) - (left.change ?? -Infinity));
    for (const trend of trends) {
      const row = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = trend.name;
      const metrics = document.createElement('p');
      metrics.textContent = trend.last
        ? `${trend.last.players} players at last observation · ${new Date(trend.last.at).toLocaleString()}`
        : 'No observations in this range.';
      const quality = document.createElement('p');
      const change = trend.change === null ? 'No change estimate' : `Change: ${trend.change}`
        + (trend.percent === null ? '' : ` (${trend.percent.toFixed(1)}%)`);
      quality.textContent = [change, `${trend.samples.length} observations`,
        trend.hasGaps ? 'Limited period coverage' : 'At least half the period covered',
        trend.rising ? 'Rising on imported data' : ''].filter(Boolean).join(' · ');
      row.append(heading, metrics, quality);
      if (trend.samples.length) {
        const points = trend.samples.slice(-12);
        const scale = Math.max(...points.map(({ players }) => players), 1);
        const chart = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = 'Recent observations';
        chart.append(summary);
        for (const point of points) {
          const label = document.createElement('label');
          label.textContent = `${new Date(point.at).toLocaleString()} · ${point.players}`;
          const bar = document.createElement('meter');
          bar.min = 0;
          bar.max = scale;
          bar.value = point.players;
          label.append(bar);
          chart.append(label);
        }
        row.append(chart);
      }
      area.append(row);
    }
  }

  scope.addEventListener('change', render);
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      if (!document.querySelector('#radar-rights').checked) throw new Error('Confirm that you can use these observations.');
      if (file.size > 2_500_000) throw new Error('Metrics file is too large.');
      const next = parseMetrics(await file.text());
      await chrome.storage.local.set({ [key]: next });
      projects = next;
      status.textContent = 'Local observations imported.';
      render();
    } catch (error) {
      status.textContent = error.message || 'Could not import observations.';
    } finally { input.value = ''; }
  });
  document.querySelector('#radar-clear').addEventListener('click', async () => {
    try {
      await chrome.storage.local.remove(key);
      projects = [];
      status.textContent = 'Observations removed.';
      render();
    } catch { status.textContent = 'Could not remove observations.'; }
  });
  chrome.storage.local.get(key).then((data) => {
    projects = data[key] ?? [];
    render();
  }).catch(() => { status.textContent = 'Could not load observations.'; });
}
