import { NextResponse, type NextRequest } from "next/server";
import { attachSessionCookie, readParticipantId, getOrCreateParticipant } from "@/lib/auth/session";
import { submitFlag } from "@/lib/ctf/challenge-service";
import { SUCCESS_MESSAGE, SUCCESS_TITLE } from "@/lib/ctf/messages";
import { firstIssue, flagSubmissionSchema } from "@/lib/validation";
import { limiters } from "@/lib/security/rate-limit";
import { checkSameOrigin, clientIp, jsonError, rateLimited, readJson } from "@/lib/security/request";

export const dynamic = "force-dynamic";


export async function POST(req: NextRequest) {
  const blocked = checkSameOrigin(req);
  if (blocked) return blocked;

  const body = await readJson(req, 2048);
  const parsed = flagSubmissionSchema.safeParse(body);
  if (!parsed.success) return jsonError(400, body === undefined ? "Invalid JSON body." : firstIssue(parsed.error));

  if (!readParticipantId(req)) {
    const sessionRl = limiters.session.check(clientIp(req));
    if (!sessionRl.allowed) return rateLimited(sessionRl);
  }
  const session = await getOrCreateParticipant(req);
  const ipRl = limiters.submitIp.check(clientIp(req));
  if (!ipRl.allowed) return attachSessionCookie(rateLimited(ipRl), session);
  const rl = limiters.submitParticipant.check(session.participant.id);
  if (!rl.allowed) {
    return attachSessionCookie(rateLimited(rl, "Too many flag submissions. Brute force is not the intended path! Try again soon."), session);
  }

  const outcome = await submitFlag(session.participant, parsed.data.flag);
  const res = outcome.correct
    ? NextResponse.json({
        correct: true,
        title: SUCCESS_TITLE,
        message: SUCCESS_MESSAGE,
        alreadySolved: outcome.alreadySolved,
        status: outcome.status,
      })
    : NextResponse.json({
        correct: false,
        title: "ACCESS DENIED",
        message: "That is not the flag. Keep investigating, Cyber Explorer.",
        status: outcome.status,
      });
  return attachSessionCookie(res, session);
}
