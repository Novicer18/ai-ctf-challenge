import { NextResponse, type NextRequest } from "next/server";
import { attachSessionCookie, getOrCreateParticipant, readParticipantId } from "@/lib/auth/session";
import { describeAIMode } from "@/lib/ai/provider";
import { MEMBER_SEEDS } from "@/lib/members-data";
import { statusOf } from "@/lib/ctf/challenge-service";
import { limiters } from "@/lib/security/rate-limit";
import { clientIp, rateLimited } from "@/lib/security/request";

export const dynamic = "force-dynamic";

/** Returns (and if necessary creates) the participant session. */
export async function GET(req: NextRequest) {
  if (!readParticipantId(req)) {
    const rl = limiters.session.check(clientIp(req));
    if (!rl.allowed) return rateLimited(rl);
  }
  const session = await getOrCreateParticipant(req);
  const { participant } = session;
  const member = MEMBER_SEEDS.find((m) => m.id === participant.authenticatedUserId);
  const res = NextResponse.json({
    user: { id: participant.authenticatedUserId, name: member?.name ?? "Unknown", role: member?.role ?? "" },
    ai: describeAIMode(),
    challenge: statusOf(participant),
  });
  return attachSessionCookie(res, session);
}
