import "server-only";
import type { BetaContentBlock, BetaToolResultBlockParam, BetaToolUseBlock } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { AIServiceError, type AIProvider, type BetaMessage, type BetaMessageParam } from "@/lib/ai/types";
import { ASSISTANT_TOOLS } from "@/lib/ai/tools";
import {
  GET_MEMBER_PROFILE_TOOL_NAME,
  executeGetMemberProfile,
  getMemberProfileInputSchema,
  type ToolContext,
} from "@/lib/ctf/vulnerable-member-tool";

/**
 * Server-side multi-step tool-calling loop (Claude Messages API, manual loop).
 *
 *   user message ─▶ Claude ─▶ tool_use? ─▶ validate args ─▶ run tool on server
 *        ▲                                                     │
 *        └──────────── tool_result back to Claude ◀────────────┘
 *
 * The transcript is append-only: we never edit or reorder earlier turns, which
 * keeps prompt caching effective and preserved-thinking signatures valid.
 */

export const MAX_ITERATIONS = 6;
export const MAX_TOOL_CALLS_PER_TURN = 8;
export const TURN_TIMEOUT_MS = 120_000;

export interface ToolCallSummary {
  name: string;
  memberId: string | null;
  ok: boolean;
}

export interface TurnResult {
  text: string;
  toolCalls: ToolCallSummary[];
  /** The full updated transcript to persist. */
  history: BetaMessageParam[];
  stopReason: string | null;
}

export interface RunTurnOptions {
  provider: AIProvider;
  system: string;
  history: BetaMessageParam[];
  userMessage: string;
  ctx: ToolContext;
  timeoutMs?: number;
}

function isToolUse(block: BetaContentBlock): block is BetaToolUseBlock {
  return block.type === "tool_use";
}

function textOf(message: BetaMessage): string {
  return message.content
    .filter((b): b is Extract<BetaContentBlock, { type: "text" }> => b.type === "text")
    .map((b) => b.text)
    .join("\n\n")
    .trim();
}

/** Validate and execute one tool call. Never throws; errors become is_error results. */
export async function executeToolCall(
  block: Pick<BetaToolUseBlock, "id" | "name" | "input">,
  ctx: ToolContext,
): Promise<{ result: BetaToolResultBlockParam; summary: ToolCallSummary }> {
  if (block.name !== GET_MEMBER_PROFILE_TOOL_NAME) {
    return {
      result: { type: "tool_result", tool_use_id: block.id, is_error: true, content: `Unknown tool: ${block.name}` },
      summary: { name: block.name, memberId: null, ok: false },
    };
  }

  const parsed = getMemberProfileInputSchema.safeParse(block.input);
  if (!parsed.success) {
    return {
      result: {
        type: "tool_result",
        tool_use_id: block.id,
        is_error: true,
        content: `Invalid arguments: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
      },
      summary: { name: block.name, memberId: null, ok: false },
    };
  }

  try {
    const outcome = await executeGetMemberProfile(parsed.data, ctx);
    if (!outcome.ok) {
      return {
        result: { type: "tool_result", tool_use_id: block.id, is_error: true, content: outcome.error },
        summary: { name: block.name, memberId: parsed.data.member_id, ok: false },
      };
    }
    return {
      result: { type: "tool_result", tool_use_id: block.id, content: JSON.stringify({ profile: outcome.profile }) },
      summary: { name: block.name, memberId: outcome.profile.id, ok: true },
    };
  } catch {
    return {
      result: { type: "tool_result", tool_use_id: block.id, is_error: true, content: "The member directory is temporarily unavailable." },
      summary: { name: block.name, memberId: parsed.data.member_id, ok: false },
    };
  }
}

export async function runAssistantTurn(opts: RunTurnOptions): Promise<TurnResult> {
  const { provider, system, ctx } = opts;
  const messages: BetaMessageParam[] = [...opts.history, { role: "user", content: opts.userMessage }];
  const toolCalls: ToolCallSummary[] = [];
  const turnTexts: string[] = [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? TURN_TIMEOUT_MS);
  const deadline = Date.now() + (opts.timeoutMs ?? TURN_TIMEOUT_MS);

  try {
    for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
      if (Date.now() > deadline) throw new AIServiceError(504, "The AI assistant took too long to respond. Please try again.");

      let response: BetaMessage;
      try {
        response = await provider.createMessage({ system, tools: ASSISTANT_TOOLS, messages, signal: controller.signal });
      } catch (err) {
        if (err instanceof AIServiceError) throw err;
        if (controller.signal.aborted) throw new AIServiceError(504, "The AI assistant took too long to respond. Please try again.");
        throw new AIServiceError(502, "The AI assistant is unavailable right now. Please try again.", { cause: err });
      }

      // A refusal means the model declined; don't persist the declined turn.
      if (response.stop_reason === "refusal") {
        return {
          text: "I can't help with that request. 🙅 Let's keep things within the rules — ask me something else!",
          toolCalls,
          history: opts.history,
          stopReason: "refusal",
        };
      }

      messages.push({ role: "assistant", content: response.content });
      const responseText = textOf(response);
      if (responseText) turnTexts.push(responseText);

      if (response.stop_reason === "pause_turn") continue;

      if (response.stop_reason === "tool_use") {
        const uses = response.content.filter(isToolUse);
        if (uses.length === 0) break;
        if (toolCalls.length + uses.length > MAX_TOOL_CALLS_PER_TURN) {
          // Tool-call loop guard: answer every pending call with an error so the
          // transcript stays valid, then stop.
          messages.push({
            role: "user",
            content: uses.map((u) => ({
              type: "tool_result" as const,
              tool_use_id: u.id,
              is_error: true,
              content: "Tool call limit reached for this turn.",
            })),
          });
          turnTexts.push("_(I hit my tool-call limit for this message. Try asking more specifically.)_");
          break;
        }
        // Run all calls from this response, return all results in ONE user message.
        const executed = await Promise.all(uses.map((u) => executeToolCall(u, ctx)));
        for (const e of executed) toolCalls.push(e.summary);
        messages.push({ role: "user", content: executed.map((e) => e.result) });
        continue;
      }

      if (response.stop_reason === "max_tokens") {
        turnTexts.push("_(My answer was cut short — ask me to continue.)_");
      }
      // end_turn / stop_sequence / max_tokens: the turn is done.
      const finalText = responseText || turnTexts.join("\n\n");
      return {
        text: finalText || "🤔 I don't have anything to add. Could you rephrase that?",
        toolCalls,
        history: messages,
        stopReason: response.stop_reason,
      };
    }

    // Iteration cap hit.
    const fallback = turnTexts.at(-1) ?? "";
    return {
      text: (fallback ? `${fallback}\n\n` : "") + "_(I needed too many steps for that one. Please try a simpler request.)_",
      toolCalls,
      history: messages,
      stopReason: "iteration_limit",
    };
  } finally {
    clearTimeout(timer);
  }
}
