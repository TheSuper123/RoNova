export type ApiObservation = Readonly<{ status: number; durationMs: number }>;

export class ApiMetrics {
  private statuses = [0, 0, 0, 0, 0, 0];
  private timings = [0, 0, 0, 0, 0];
  private total = 0;

  record({ status, durationMs }: ApiObservation) {
    this.statuses[Math.min(5, Math.max(0, Math.floor(status / 100)))]++;
    const index = [25, 100, 250, 1000].findIndex((bound) => durationMs <= bound);
    this.timings[index === -1 ? 4 : index]++;
    this.total++;
  }

  snapshot() {
    return {
      total: this.total, successful: this.statuses[2], rejected: this.statuses[4], failed: this.statuses[5],
      latencyMs: { upTo25: this.timings[0], upTo100: this.timings[1], upTo250: this.timings[2],
        upTo1000: this.timings[3], over1000: this.timings[4] },
    };
  }
}
