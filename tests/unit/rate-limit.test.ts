import { describe, expect, it } from "vitest";
import { RateLimiter } from "@/lib/security/rate-limit";

describe("RateLimiter", () => {
  it("allows up to the limit then blocks with a retry-after", () => {
    const rl = new RateLimiter(3, 60_000);
    const t = 1_000_000;
    expect(rl.check("a", t).allowed).toBe(true);
    expect(rl.check("a", t + 1).allowed).toBe(true);
    expect(rl.check("a", t + 2).allowed).toBe(true);
    const blocked = rl.check("a", t + 3);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("tracks keys independently", () => {
    const rl = new RateLimiter(1, 60_000);
    expect(rl.check("a").allowed).toBe(true);
    expect(rl.check("b").allowed).toBe(true);
    expect(rl.check("a").allowed).toBe(false);
  });

  it("frees capacity once the window slides", () => {
    const rl = new RateLimiter(1, 1_000);
    expect(rl.check("a", 0).allowed).toBe(true);
    expect(rl.check("a", 500).allowed).toBe(false);
    expect(rl.check("a", 1_001).allowed).toBe(true);
  });
});
