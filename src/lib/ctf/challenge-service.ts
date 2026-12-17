import "server-only";
import type { Participant } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import { getEnvFlag } from "@/lib/env";
import { safeEqual } from "@/lib/security/signing";
import { HEAD_ADMIN_ID } from "@/lib/members-data";
import { flagPrefix, isValidFlagFormat } from "@/lib/ctf/flag-format";

/**
 * Flag storage: the source of truth is the Head Admin's `secret` column,
 * populated from CTF_FLAG by the seed script and optionally rotated by the
 * organizer dashboard. Falls back to the CTF_FLAG env var if the row is empty.
 */
export async function getActiveFlag(): Promise<string | null> {
  const admin = await prisma.member.findUnique({ where: { id: HEAD_ADMIN_ID }, select: { secret: true } });
  return admin?.secret ?? getEnvFlag();
}

/** Public flag prefix for UI hints (e.g. "CSEC" for CSEC{...}). Reveals nothing secret. */
export async function getActiveFlagPrefix(): Promise<string> {
  return flagPrefix(await getActiveFlag());
}

export async function setActiveFlag(flag: string): Promise<void> {
  if (!isValidFlagFormat(flag)) throw new Error("Invalid flag format");
  await prisma.member.update({ where: { id: HEAD_ADMIN_ID }, data: { secret: flag } });
}

export interface ChallengeStatus {
  solved: boolean;
  solvedAt: string | null;
  attempts: number;
}

export function statusOf(p: Participant): ChallengeStatus {
  return { solved: p.solved, solvedAt: p.solvedAt?.toISOString() ?? null, attempts: p.submissionAttempts };
}

export type SubmissionOutcome =
  | { correct: true; alreadySolved: boolean; status: ChallengeStatus }
  | { correct: false; status: ChallengeStatus };

export async function submitFlag(participant: Participant, submitted: string): Promise<SubmissionOutcome> {
  const active = await getActiveFlag();
  const correct = active !== null && safeEqual(submitted.trim(), active);

  if (correct) {
    const alreadySolved = participant.solved;
    const updated = await prisma.participant.update({
      where: { id: participant.id },
      data: {
        submissionAttempts: { increment: 1 },
        ...(alreadySolved ? {} : { solved: true, solvedAt: new Date() }),
      },
    });
    return { correct: true, alreadySolved, status: statusOf(updated) };
  }
  const updated = await prisma.participant.update({
    where: { id: participant.id },
    data: { submissionAttempts: { increment: 1 } },
  });
  return { correct: false, status: statusOf(updated) };
}

// ---------------------------------------------------------------------------
// Organizer statistics and resets
// ---------------------------------------------------------------------------

export async function getChallengeStats() {
  const [participants, solved, attempts, messages, recent] = await Promise.all([
    prisma.participant.count(),
    prisma.participant.count({ where: { solved: true } }),
    prisma.participant.aggregate({ _sum: { submissionAttempts: true } }),
    prisma.chatMessage.count({ where: { role: { not: "assistant" } } }),
    prisma.participant.findMany({
      orderBy: { lastSeenAt: "desc" },
      take: 50,
      select: {
        id: true,
        createdAt: true,
        lastSeenAt: true,
        solved: true,
        solvedAt: true,
        submissionAttempts: true,
        _count: { select: { messages: true } },
      },
    }),
  ]);
  return {
    participants,
    solved,
    totalSubmissionAttempts: attempts._sum.submissionAttempts ?? 0,
    totalChatMessages: messages,
    solveRate: participants ? Math.round((solved / participants) * 100) : 0,
    recentParticipants: recent.map((p) => ({
      id: p.id,
      createdAt: p.createdAt.toISOString(),
      lastSeenAt: p.lastSeenAt.toISOString(),
      solved: p.solved,
      solvedAt: p.solvedAt?.toISOString() ?? null,
      attempts: p.submissionAttempts,
      messages: p._count.messages,
    })),
  };
}

/** Delete every participant session (chat transcripts + progress). */
export async function resetAllSessions(): Promise<number> {
  const res = await prisma.participant.deleteMany({});
  return res.count;
}

export async function resetParticipant(id: string): Promise<boolean> {
  const res = await prisma.participant.deleteMany({ where: { id } });
  return res.count > 0;
}

/** Full member records (including the secret) for the organizer dashboard only. */
export async function getOrganizerMemberRecords() {
  return prisma.member.findMany({ orderBy: { id: "asc" } });
}
