import { NextResponse, type NextRequest } from "next/server";
import {
  checkOrganizerPassword,
  clearOrganizerCookie,
  isOrganizer,
  isOrganizerEnabled,
  setOrganizerCookie,
} from "@/lib/auth/organizer";
import { organizerLoginSchema } from "@/lib/validation";
import { limiters } from "@/lib/security/rate-limit";
import { checkSameOrigin, clientIp, jsonError, rateLimited, readJson } from "@/lib/security/request";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return NextResponse.json({ enabled: isOrganizerEnabled(), authenticated: isOrganizer(req) });
}

/** Organizer login. */
export async function POST(req: NextRequest) {
  const blocked = checkSameOrigin(req);
  if (blocked) return blocked;
  if (!isOrganizerEnabled()) return jsonError(503, "Organizer area is disabled. Set ORGANIZER_PASSWORD on the server.");

  const rl = limiters.organizerLogin.check(clientIp(req));
  if (!rl.allowed) return rateLimited(rl, "Too many login attempts. Try again in a few minutes.");

  const parsed = organizerLoginSchema.safeParse(await readJson(req, 1024));
  if (!parsed.success || !checkOrganizerPassword(parsed.data.password)) {
    return jsonError(401, "Invalid organizer password.");
  }
  const res = NextResponse.json({ ok: true });
  setOrganizerCookie(res);
  return res;
}

/** Organizer logout. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  clearOrganizerCookie(res);
  return res;
}
