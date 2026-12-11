import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getSessionSecret } from "@/lib/env";

/** HMAC-SHA256 sign a value: returns "value.signature" (base64url). */
export function sign(value: string, purpose: string): string {
  const mac = createHmac("sha256", getSessionSecret()).update(`${purpose}:${value}`).digest("base64url");
  return `${value}.${mac}`;
}

/** Verify a signed token and return the original value, or null if tampered. */
export function unsign(token: string | undefined | null, purpose: string): string | null {
  if (!token || token.length > 512) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const value = token.slice(0, idx);
  const expected = sign(value, purpose);
  return safeEqual(expected, token) ? value : null;
}

/** Constant-time string comparison (length-safe). */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) {
    // Still burn comparable time to avoid a trivial length oracle.
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}
