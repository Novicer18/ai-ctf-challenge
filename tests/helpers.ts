import { NextRequest } from "next/server";
import type { AIProvider, AIRequest, BetaMessage } from "@/lib/ai/types";
import { prisma } from "@/lib/database/prisma";
import { resetAllRateLimits } from "@/lib/security/rate-limit";
import { HEAD_ADMIN_ID } from "@/lib/members-data";

export const TEST_FLAG = "CSEC-ASTU{test_flag_for_vitest_only}";
export const BASE = "http://localhost:3000";

export function makeRequest(
  path: string,
  init: { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> } = {},
): NextRequest {
  const headers: Record<string, string> = { host: "localhost:3000", ...(init.headers ?? {}) };
  if (init.body !== undefined && !headers["content-type"]) headers["content-type"] = "application/json";
  if (init.cookie) headers.cookie = init.cookie;
  return new NextRequest(new URL(path, BASE), {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : typeof init.body === "string" ? init.body : JSON.stringify(init.body),
  });
}

/** Extract "name=value" pairs from Set-Cookie headers for reuse in later requests. */
export function cookiesFrom(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

export async function resetState() {
  resetAllRateLimits();
  await prisma.participant.deleteMany({});
  await prisma.member.update({ where: { id: HEAD_ADMIN_ID }, data: { secret: TEST_FLAG } });
}

// --- Scripted AI provider for deterministic tests --------------------------

export function textBlock(text: string) {
  return { type: "text", text, citations: null };
}
export function toolUseBlock(id: string, memberId: unknown, name = "get_member_profile") {
  return { type: "tool_use", id, name, input: { member_id: memberId } };
}
export function aiMessage(content: unknown[], stop_reason: string): BetaMessage {
  return {
    id: `msg_test_${Math.random().toString(36).slice(2)}`,
    type: "message",
    role: "assistant",
    model: "scripted",
    content,
    stop_reason,
    stop_sequence: null,
    usage: { input_tokens: 0, output_tokens: 0 },
  } as unknown as BetaMessage;
}

export class ScriptedProvider implements AIProvider {
  readonly mode = "mock" as const;
  readonly label = "Scripted";
  readonly model = "scripted";
  readonly requests: AIRequest[] = [];
  constructor(private readonly steps: Array<(req: AIRequest) => BetaMessage | Promise<BetaMessage>>) {}
  async createMessage(req: AIRequest): Promise<BetaMessage> {
    // Snapshot the request (messages are mutated by the loop afterwards).
    this.requests.push({ ...req, messages: structuredClone(req.messages) });
    const step = this.steps[Math.min(this.requests.length - 1, this.steps.length - 1)];
    return step(req);
  }
}
