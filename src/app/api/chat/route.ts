import { NextResponse, type NextRequest } from "next/server";
import { attachSessionCookie, readParticipantId, getOrCreateParticipant, getParticipant } from "@/lib/auth/session";
import { clearChat, getChatHistory, getMessageQuota, sendChatMessage } from "@/lib/ai/chat-service";
import { MAX_GUEST_MESSAGES } from "@/lib/ctf/messages";
import { AIServiceError } from "@/lib/ai/types";
import { chatMessageSchema, firstIssue } from "@/lib/validation";
import { limiters } from "@/lib/security/rate-limit";
import { checkSameOrigin, clientIp, jsonError, rateLimited, readJson } from "@/lib/security/request";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** GET: this participant's own chat history and message allowance. */
export async function GET(req: NextRequest) {
  const participant = await getParticipant(req);
  if (!participant) return NextResponse.json({ messages: [], quota: { used: 0, limit: MAX_GUEST_MESSAGES } });
  const [messages, quota] = await Promise.all([getChatHistory(participant.id), getMessageQuota(participant.id)]);
  return NextResponse.json({ messages, quota });
}

/** POST: send a message to the AI assistant. */
export async function POST(req: NextRequest) {
  const blocked = checkSameOrigin(req);
  if (blocked) return blocked;

  const body = await readJson(req);
  const parsed = chatMessageSchema.safeParse(body);
  if (!parsed.success) return jsonError(400, body === undefined ? "Invalid JSON body." : firstIssue(parsed.error));

  if (!readParticipantId(req)) {
    const sessionRl = limiters.session.check(clientIp(req));
    if (!sessionRl.allowed) return rateLimited(sessionRl);
  }
  const session = await getOrCreateParticipant(req);
  const ipRl = limiters.chatIp.check(clientIp(req));
  if (!ipRl.allowed) return attachSessionCookie(rateLimited(ipRl), session);
  const rl = limiters.chatParticipant.check(session.participant.id);
  if (!rl.allowed) return attachSessionCookie(rateLimited(rl, "You're chatting faster than my circuits can handle. Take a breath!"), session);

  try {
    const result = await sendChatMessage(session.participant, parsed.data.message);
    return attachSessionCookie(NextResponse.json(result), session);
  } catch (err) {
    if (err instanceof AIServiceError) {
      if (err.status >= 500) console.error("[chat] AI error:", describeCause(err.cause));
      return attachSessionCookie(jsonError(err.status, err.publicMessage), session);
    }
    console.error("[chat] unexpected error");
    return attachSessionCookie(jsonError(500, "Something went wrong. Please try again."), session);
  }
}

/** DELETE: clear this participant's conversation. */
export async function DELETE(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.get("host")) return jsonError(403, "Cross-origin request blocked.");
    } catch {
      return jsonError(403, "Cross-origin request blocked.");
    }
  }
  const participant = await getParticipant(req);
  if (participant) await clearChat(participant.id);
  return NextResponse.json({ ok: true });
}

/** Server-log-only diagnostics: error class, message and low-level network code. Never sent to clients. */
function describeCause(cause: unknown): string {
  if (!(cause instanceof Error)) return "unknown";
  const inner = (cause as Error & { cause?: { code?: string; message?: string } }).cause;
  return [cause.name, cause.message, inner?.code, inner?.message].filter(Boolean).join(" | ").slice(0, 500);
}
