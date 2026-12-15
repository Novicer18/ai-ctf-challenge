import { NextResponse, type NextRequest } from "next/server";
import { attachSessionCookie, getOrCreateParticipant, readParticipantId } from "@/lib/auth/session";
import { describeAIMode } from "@/lib/ai/provider";
import { participantIdentity } from "@/lib/members-data";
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
  const res = NextResponse.json({
    user: participantIdentity(),
    ai: describeAIMode(),
    challenge: statusOf(participant),
  });
  return attachSessionCookie(res, session);
}
