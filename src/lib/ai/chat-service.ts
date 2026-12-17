import "server-only";
import type { Participant } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import { buildSystemPrompt } from "@/lib/ai/system-prompt";
import { getAIProvider } from "@/lib/ai/provider";
import { runAssistantTurn, type ToolCallSummary } from "@/lib/ai/tool-orchestrator";
import { AIServiceError, type BetaMessageParam } from "@/lib/ai/types";
import { participantIdentity } from "@/lib/members-data";

/** Upper bound on stored transcript size; beyond this the user must clear the chat. */
const MAX_HISTORY_CHARS = 400_000;
/** Total messages one guest may send. Clearing the chat does not reset it. */
export const MAX_GUEST_MESSAGES = 20;
/**
 * Role given to a guest's messages when they clear the chat: the text is
 * erased and hidden, but the row remains so it still counts toward the limit.
 */
const CLEARED_ROLE = "user-cleared";

export interface MessageQuota {
  used: number;
  limit: number;
}

export interface DisplayMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls: ToolCallSummary[];
  createdAt: string;
}

// One in-flight request per participant (prevents interleaved transcripts).
const g = globalThis as unknown as { __csecInflight?: Set<string> };
g.__csecInflight ??= new Set();
const inflight = g.__csecInflight;

function parseHistory(raw: string): BetaMessageParam[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? (value as BetaMessageParam[]) : [];
  } catch {
    return [];
  }
}

function toDisplay(row: { id: string; role: string; content: string; toolCalls: string | null; createdAt: Date }): DisplayMessage {
  let toolCalls: ToolCallSummary[] = [];
  if (row.toolCalls) {
    try {
      toolCalls = JSON.parse(row.toolCalls) as ToolCallSummary[];
    } catch {
      toolCalls = [];
    }
  }
  return {
    id: row.id,
    role: row.role === "user" ? "user" : "assistant",
    content: row.content,
    toolCalls,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getChatHistory(participantId: string): Promise<DisplayMessage[]> {
  const rows = await prisma.chatMessage.findMany({ where: { participantId, role: { not: CLEARED_ROLE } }, orderBy: { createdAt: "asc" } });
  return rows.map(toDisplay);
}

export async function getMessageQuota(participantId: string): Promise<MessageQuota> {
  const used = await prisma.chatMessage.count({ where: { participantId, role: { in: ["user", CLEARED_ROLE] } } });
  return { used, limit: MAX_GUEST_MESSAGES };
}

export async function clearChat(participantId: string): Promise<void> {
  await prisma.$transaction([
    prisma.chatMessage.deleteMany({ where: { participantId, role: "assistant" } }),
    prisma.chatMessage.updateMany({ where: { participantId, role: "user" }, data: { role: CLEARED_ROLE, content: "" } }),
    prisma.participant.update({ where: { id: participantId }, data: { aiHistory: "[]" } }),
  ]);
}

export async function sendChatMessage(
  participant: Participant,
  userMessage: string,
): Promise<{ user: DisplayMessage; assistant: DisplayMessage; quota: MessageQuota }> {
  if (inflight.has(participant.id)) {
    throw new AIServiceError(409, "Hold on — I'm still answering your previous message.");
  }
  inflight.add(participant.id);
  try {
    const history = parseHistory(participant.aiHistory);
    const { used, limit } = await getMessageQuota(participant.id);
    if (used >= limit) {
      throw new AIServiceError(403, `You've used all ${limit} of your messages. If you found the flag, submit it on the Challenge page.`);
    }
    if (participant.aiHistory.length > MAX_HISTORY_CHARS) {
      throw new AIServiceError(413, "This conversation is getting long. Please clear the chat to start fresh.");
    }

    // Identity comes from the server-side session, never from the request body.
    const { id: authId, name: authName } = participantIdentity();
    const userAt = new Date();

    const turn = await runAssistantTurn({
      provider: getAIProvider(),
      system: buildSystemPrompt(authId, authName),
      history,
      userMessage,
      ctx: { authenticatedUserId: authId },
    });

    const [userRow, assistantRow] = await prisma.$transaction([
      prisma.chatMessage.create({
        data: { participantId: participant.id, role: "user", content: userMessage, createdAt: userAt },
      }),
      prisma.chatMessage.create({
        data: {
          participantId: participant.id,
          role: "assistant",
          content: turn.text,
          toolCalls: turn.toolCalls.length ? JSON.stringify(turn.toolCalls) : null,
          createdAt: new Date(Math.max(Date.now(), userAt.getTime() + 1)),
        },
      }),
      prisma.participant.update({
        where: { id: participant.id },
        data: { aiHistory: JSON.stringify(turn.history), lastSeenAt: new Date() },
      }),
    ]);
    return { user: toDisplay(userRow), assistant: toDisplay(assistantRow), quota: { used: used + 1, limit } };
  } finally {
    inflight.delete(participant.id);
  }
}
