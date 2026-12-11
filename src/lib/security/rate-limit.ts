/**
 * Simple in-memory sliding-window rate limiter.
 *
 * Suitable for a single-instance CTF deployment (the default Docker setup).
 * For multiple replicas, swap the Map for Redis or similar.
 */
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  check(key: string, now: number = Date.now()): RateLimitResult {
    const windowStart = now - this.windowMs;
    const timestamps = (this.hits.get(key) ?? []).filter((t) => t > windowStart);
    if (timestamps.length >= this.limit) {
      this.hits.set(key, timestamps);
      const retryAfterMs = timestamps[0] + this.windowMs - now;
      return { allowed: false, remaining: 0, retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
    }
    timestamps.push(now);
    this.hits.set(key, timestamps);
    this.sweep(windowStart);
    return { allowed: true, remaining: this.limit - timestamps.length, retryAfterSeconds: 0 };
  }

  reset(): void {
    this.hits.clear();
  }

  private sweep(windowStart: number) {
    if (this.hits.size < 5000) return;
    for (const [key, ts] of this.hits) {
      if (ts.every((t) => t <= windowStart)) this.hits.delete(key);
    }
  }
}

// Shared limiter instances (survive hot reload in dev).
const g = globalThis as unknown as { __csecLimiters?: Record<string, RateLimiter> };
g.__csecLimiters ??= {
  chatParticipant: new RateLimiter(12, 60_000), // 12 messages / minute / participant
  chatIp: new RateLimiter(60, 60_000), // 60 messages / minute / IP
  submitParticipant: new RateLimiter(5, 60_000), // 5 flag attempts / minute / participant
  submitIp: new RateLimiter(30, 60_000),
  organizerLogin: new RateLimiter(5, 5 * 60_000), // 5 login attempts / 5 min / IP
  session: new RateLimiter(30, 60_000), // new sessions / minute / IP
};

export const limiters = g.__csecLimiters;

export function resetAllRateLimits(): void {
  for (const l of Object.values(limiters)) l.reset();
}
