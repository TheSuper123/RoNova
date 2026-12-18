export const ranges = Object.freeze({ '24h': 1, '7d': 7, '30d': 30, '90d': 90 });
const day = 86_400_000;

export function parseMetrics(raw) {
  const bundle = JSON.parse(raw);
  if (!bundle || bundle.version !== 1 || !Array.isArray(bundle.projects) || bundle.projects.length > 30) {
    throw new Error('Unsupported metrics file.');
  }
  const projects = new Set();
  return bundle.projects.map((project) => {
    if (!project || typeof project.name !== 'string' || !project.name.trim() || project.name.length > 100
      || projects.has(project.name.trim()) || !Array.isArray(project.samples) || project.samples.length > 2000) {
      throw new Error('Invalid project or too many observations.');
    }
    const seen = new Set();
    const samples = project.samples.map((sample) => {
      if (!sample || typeof sample.at !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(sample.at)
        || !Number.isSafeInteger(sample.players) || sample.players < 0 || sample.players > 100_000_000) {
        throw new Error('Invalid observation.');
      }
      const at = Date.parse(sample.at);
      if (!Number.isFinite(at) || !new Date(at).toISOString().startsWith(sample.at.slice(0, 19))
        || seen.has(at)) throw new Error('Invalid or duplicate observation time.');
      seen.add(at);
      return { at, players: sample.players };
    }).sort((left, right) => left.at - right.at);
    projects.add(project.name.trim());
    return { name: project.name.trim(), samples };
  });
}

export function projectTrend(project, range, end) {
  if (!Object.hasOwn(ranges, range)) throw new Error('Invalid trend range.');
  const span = ranges[range] * day;
  const start = end - span;
  const samples = project.samples.filter(({ at }) => at >= start && at <= end);
  const first = samples[0];
  const last = samples.at(-1);
  const coverage = samples.length >= 2 ? (last.at - first.at) / span : 0;
  let largestGap = 0;
  for (let index = 1; index < samples.length; index++) {
    largestGap = Math.max(largestGap, samples[index].at - samples[index - 1].at);
  }
  const change = samples.length >= 2 ? last.players - first.players : null;
  const percent = change !== null && first.players > 0 ? 100 * change / first.players : null;
  return { name: project.name, samples, last, change, percent, coverage,
    hasGaps: largestGap > span / 2 || coverage < 0.5,
    rising: samples.length >= 3 && coverage >= 0.5 && largestGap <= span / 2 && change > 0 };
}
