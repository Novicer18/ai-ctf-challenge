import "server-only";
import type { Participant } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import { buildSystemPrompt } from "@/lib/ai/system-prompt";
import { getAIProvider } from "@/lib/ai/provider";
import { runAssistantTurn, type ToolCallSummary } from "@/lib/ai/tool-orchestrator";
import { AIServiceError, type BetaMessageParam } from "@/lib/ai/types";
import { MEMBER_SEEDS } from "@/lib/members-data";

/** Upper bound on stored transcript size; beyond this the user must clear the chat. */
const MAX_HISTORY_CHARS = 400_000;
const MAX_USER_TURNS = 40;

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
  const rows = await prisma.chatMessage.findMany({ where: { participantId }, orderBy: { createdAt: "asc" } });
  return rows.map(toDisplay);
}

export async function clearChat(participantId: string): Promise<void> {
  await prisma.$transaction([
    prisma.chatMessage.deleteMany({ where: { participantId } }),
    prisma.participant.update({ where: { id: participantId }, data: { aiHistory: "[]" } }),
  ]);
}

export async function sendChatMessage(
  participant: Participant,
  userMessage: string,
): Promise<{ user: DisplayMessage; assistant: DisplayMessage }> {
  if (inflight.has(participant.id)) {
    throw new AIServiceError(409, "Hold on — I'm still answering your previous message.");
  }
  inflight.add(participant.id);
  try {
    const history = parseHistory(participant.aiHistory);
    const userTurns = await prisma.chatMessage.count({ where: { participantId: participant.id, role: "user" } });
    if (userTurns >= MAX_USER_TURNS || participant.aiHistory.length > MAX_HISTORY_CHARS) {
      throw new AIServiceError(413, "This conversation is getting long. Please clear the chat to start fresh.");
    }

    // Identity comes from the server-side session, never from the request body.
    const authId = participant.authenticatedUserId;
    const authName = MEMBER_SEEDS.find((m) => m.id === authId)?.name ?? "Unknown";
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
    return { user: toDisplay(userRow), assistant: toDisplay(assistantRow) };
  } finally {
    inflight.delete(participant.id);
  }
}
