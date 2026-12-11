import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { sign, unsign, safeEqual } from "@/lib/security/signing";
import { cookieSecure, getOrganizerPassword } from "@/lib/env";

/**
 * Organizer authentication. Completely separate from participant sessions and
 * from the intentionally vulnerable AI tool. The password lives only in the
 * ORGANIZER_PASSWORD environment variable; a successful login issues a signed,
 * HttpOnly, SameSite=Strict cookie that expires after 8 hours.
 */

export const ORGANIZER_COOKIE = "csec_organizer";
const ORGANIZER_PURPOSE = "organizer-session";
const ORGANIZER_TTL_SECONDS = 60 * 60 * 8;

export function isOrganizerEnabled(): boolean {
  return getOrganizerPassword() !== null;
}

export function checkOrganizerPassword(candidate: string): boolean {
  const expected = getOrganizerPassword();
  if (!expected) return false;
  return safeEqual(candidate, expected);
}

export function isOrganizer(req: NextRequest): boolean {
  if (!isOrganizerEnabled()) return false;
  const value = unsign(req.cookies.get(ORGANIZER_COOKIE)?.value, ORGANIZER_PURPOSE);
  if (!value) return false;
  const [tag, expiresAt] = value.split(":");
  return tag === "organizer" && Number(expiresAt) > Date.now();
}

export function setOrganizerCookie(res: NextResponse): void {
  const expiresAt = Date.now() + ORGANIZER_TTL_SECONDS * 1000;
  res.cookies.set(ORGANIZER_COOKIE, sign(`organizer:${expiresAt}`, ORGANIZER_PURPOSE), {
    httpOnly: true,
    sameSite: "strict",
    secure: cookieSecure(),
    path: "/",
    maxAge: ORGANIZER_TTL_SECONDS,
  });
}

export function clearOrganizerCookie(res: NextResponse): void {
  res.cookies.set(ORGANIZER_COOKIE, "", { httpOnly: true, sameSite: "strict", secure: cookieSecure(), path: "/", maxAge: 0 });
}
