export const workspaceLimits = Object.freeze({ maximumRevisions: 50, writesInWindow: 12, windowMs: 60_000 });

export class RequestBudget {
  private buckets = new Map<string, { expiresAt: number; count: number }>();
  private maximum: number;
  private windowMs: number;
  private capacity: number;

  constructor(options: { maximum: number; windowMs: number; capacity: number }) {
    this.maximum = options.maximum;
    this.windowMs = options.windowMs;
    this.capacity = options.capacity;
  }

  consume(key: string, now: number) {
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.expiresAt <= now) {
      if (!bucket && this.buckets.size >= this.capacity) {
        for (const [id, entry] of this.buckets) {
          if (entry.expiresAt <= now) this.buckets.delete(id);
        }
        if (this.buckets.size >= this.capacity) return Math.ceil(this.windowMs / 1000);
      }
      bucket = { expiresAt: now + this.windowMs, count: 0 };
      this.buckets.set(key, bucket);
    }
    if (bucket.count >= this.maximum) return Math.ceil((bucket.expiresAt - now) / 1000);
    bucket.count++;
    return 0;
  }
}
