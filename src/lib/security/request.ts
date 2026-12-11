import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { trustProxy } from "@/lib/env";
import type { RateLimitResult } from "@/lib/security/rate-limit";

/** Best-effort client IP for rate limiting. Only trusts proxy headers when configured. */
export function clientIp(req: NextRequest): string {
  if (trustProxy()) {
    const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (fwd) return fwd;
    const real = req.headers.get("x-real-ip")?.trim();
    if (real) return real;
  }
  return "direct";
}

/**
 * CSRF defence for state-changing requests (in addition to SameSite=Strict
 * cookies): the request must be JSON and, when the browser sends an Origin
 * header, it must match the Host the request was sent to.
 */
export function checkSameOrigin(req: NextRequest): NextResponse | null {
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return jsonError(415, "Requests must use Content-Type: application/json.");
  }
  const origin = req.headers.get("origin");
  if (origin) {
    const host = (trustProxy() && req.headers.get("x-forwarded-host")) || req.headers.get("host");
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (!host || originHost !== host) return jsonError(403, "Cross-origin request blocked.");
  }
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return jsonError(403, "Cross-site request blocked.");
  }
  return null;
}

export function jsonError(status: number, message: string, extra?: Record<string, unknown>): NextResponse {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export function rateLimited(result: RateLimitResult, message = "Too many requests. Slow down, Cyber Explorer!"): NextResponse {
  return NextResponse.json(
    { error: message, retryAfterSeconds: result.retryAfterSeconds },
    { status: 429, headers: { "Retry-After": String(result.retryAfterSeconds) } },
  );
}

/** Parse a JSON body safely with a size cap. Returns undefined on failure. */
export async function readJson(req: NextRequest, maxBytes = 16_384): Promise<unknown | undefined> {
  const text = await req.text();
  if (text.length > maxBytes) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
