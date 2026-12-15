import "server-only";
import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import type { Participant } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import { sign, unsign } from "@/lib/security/signing";
import { cookieSecure } from "@/lib/env";
import { DEFAULT_AUTHENTICATED_USER_ID } from "@/lib/members-data";

/**
 * Anonymous participant sessions.
 *
 * Each browser gets a random participant ID stored in a signed, HttpOnly,
 * SameSite=Strict cookie. The participant row records the *server-side*
 * authenticated identity (always an anonymous guest for this challenge), the
 * private chat transcript, and challenge progress. No personal data is
 * collected.
 */

export const SESSION_COOKIE = "csec_session";
const SESSION_PURPOSE = "participant-session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export interface SessionResult {
  participant: Participant;
  /** True when a new participant was created; the caller must set the cookie. */
  isNew: boolean;
}

export function readParticipantId(req: NextRequest): string | null {
  return unsign(req.cookies.get(SESSION_COOKIE)?.value, SESSION_PURPOSE);
}

/** Look up the participant for this request (does not create one). */
export async function getParticipant(req: NextRequest): Promise<Participant | null> {
  const id = readParticipantId(req);
  if (!id) return null;
  return prisma.participant.findUnique({ where: { id } });
}

/** Get the current participant, creating a fresh session if needed. */
export async function getOrCreateParticipant(req: NextRequest): Promise<SessionResult> {
  const existing = await getParticipant(req);
  if (existing) {
    // Touch at most once a minute to keep writes cheap.
    if (Date.now() - existing.lastSeenAt.getTime() > 60_000) {
      const updated = await prisma.participant.update({
        where: { id: existing.id },
        data: { lastSeenAt: new Date() },
      });
      return { participant: updated, isNew: false };
    }
    return { participant: existing, isNew: false };
  }
  const participant = await prisma.participant.create({
    data: { id: randomUUID(), authenticatedUserId: DEFAULT_AUTHENTICATED_USER_ID },
  });
  return { participant, isNew: true };
}

export function attachSessionCookie(res: NextResponse, session: SessionResult): NextResponse {
  if (session.isNew) {
    res.cookies.set(SESSION_COOKIE, sign(session.participant.id, SESSION_PURPOSE), {
      httpOnly: true,
      sameSite: "strict",
      secure: cookieSecure(),
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });
  }
  return res;
}
