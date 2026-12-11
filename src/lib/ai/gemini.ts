import "server-only";
import { randomUUID } from "node:crypto";
import { getAIConfig } from "@/lib/env";
import {
  AIServiceError,
  type AIProvider,
  type AIRequest,
  type BetaMessage,
  type BetaMessageParam,
  type BetaTool,
} from "@/lib/ai/types";

/**
 * Google Gemini provider (Google AI Studio API key), using the Gemini REST API
 * `models/{model}:generateContent` with function calling.
 *
 * The rest of the app (tool-orchestrator, chat-service) speaks the Messages-API
 * transcript format. This adapter translates that transcript to Gemini
 * `contents`, and Gemini's response back into an equivalent assistant message
 * (text + tool_use blocks), so the orchestration loop, validation and the
 * intentionally vulnerable tool behave identically for every provider.
 *
 * Gemini "thought signatures" (opaque tokens attached to parts when the model
 * thinks) must be sent back unchanged on later turns for multi-step function
 * calling to work. They are stored on the transcript blocks as
 * `gemini_thought_signature` and replayed here.
 */

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta";
const REQUEST_TIMEOUT_MS = 60_000;

// ---- Gemini wire types (subset) ---------------------------------------------

interface GeminiFunctionCall {
  id?: string;
  name: string;
  args?: Record<string, unknown>;
}

interface GeminiPart {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: GeminiFunctionCall;
  functionResponse?: { id?: string; name: string; response: Record<string, unknown> };
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: GeminiPart[] }; finishReason?: string }>;
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

const REFUSAL_FINISH_REASONS = new Set([
  "SAFETY",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "SPII",
  "RECITATION",
  "IMAGE_SAFETY",
]);

type Block = Record<string, unknown> & { type: string };

// ---- Request translation -------------------------------------------------------

/** Gemini's `parameters` accepts an OpenAPI-style subset: drop unsupported keywords. */
function toGeminiSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toGeminiSchema);
  if (!schema || typeof schema !== "object") return schema;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema as Record<string, unknown>)) {
    if (k === "additionalProperties" || k === "$schema" || k === "strict") continue;
    out[k] = toGeminiSchema(v);
  }
  return out;
}

export function toGeminiTools(tools: BetaTool[]) {
  if (tools.length === 0) return undefined;
  return [
    {
      functionDeclarations: tools.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: toGeminiSchema(t.input_schema),
      })),
    },
  ];
}

function toolResultText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((c) => (c && typeof c === "object" && "text" in c ? String((c as { text: unknown }).text) : "")).join("");
  }
  return "";
}

/** Convert the stored transcript into Gemini `contents`. */
export function toGeminiContents(messages: BetaMessageParam[]): GeminiContent[] {
  // tool_use id -> function name, needed to label functionResponse parts.
  const toolNames = new Map<string, string>();
  for (const m of messages) {
    if (m.role !== "assistant" || typeof m.content === "string") continue;
    for (const b of m.content as unknown as Block[]) {
      if (b.type === "tool_use") toolNames.set(String(b.id), String(b.name));
    }
  }

  const contents: GeminiContent[] = [];
  for (const m of messages) {
    const role = m.role === "assistant" ? "model" : "user";
    const parts: GeminiPart[] = [];
    if (typeof m.content === "string") {
      if (m.content) parts.push({ text: m.content });
    } else {
      for (const b of m.content as unknown as Block[]) {
        const sig = typeof b.gemini_thought_signature === "string" ? { thoughtSignature: b.gemini_thought_signature } : {};
        if (b.type === "text" && typeof b.text === "string" && b.text) {
          parts.push({ text: b.text, ...sig });
        } else if (b.type === "tool_use") {
          const id = String(b.id);
          parts.push({
            functionCall: { ...(id.startsWith("gemini_") ? {} : { id }), name: String(b.name), args: (b.input ?? {}) as Record<string, unknown> },
            ...sig,
          });
        } else if (b.type === "tool_result") {
          const id = String(b.tool_use_id);
          const text = toolResultText(b.content);
          let payload: Record<string, unknown>;
          if (b.is_error) payload = { error: text };
          else {
            try {
              const parsed = JSON.parse(text);
              payload = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { result: parsed };
            } catch {
              payload = { result: text };
            }
          }
          parts.push({
            functionResponse: { ...(id.startsWith("gemini_") ? {} : { id }), name: toolNames.get(id) ?? "unknown_tool", response: payload },
          });
        }
        // thinking / other provider-specific blocks are not sent to Gemini.
      }
    }
    if (parts.length === 0) continue;
    const last = contents.at(-1);
    if (last && last.role === role) last.parts.push(...parts); // merge same-role turns
    else contents.push({ role, parts });
  }
  return contents;
}

// ---- Response translation ------------------------------------------------------

export function fromGeminiResponse(data: GeminiResponse, model: string): BetaMessage {
  const candidate = data.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  const content: Block[] = [];

  for (const p of parts) {
    if (p.thought) continue; // never surface model thoughts
    const sig = p.thoughtSignature ? { gemini_thought_signature: p.thoughtSignature } : {};
    if (p.functionCall) {
      content.push({
        type: "tool_use",
        id: p.functionCall.id ? String(p.functionCall.id) : `gemini_${randomUUID().replace(/-/g, "")}`,
        name: p.functionCall.name,
        input: p.functionCall.args ?? {},
        ...sig,
      });
    } else if (typeof p.text === "string" && p.text) {
      content.push({ type: "text", text: p.text, citations: null, ...sig });
    } else if (p.thoughtSignature && content.length > 0) {
      // Signature delivered on an otherwise empty part: keep it with the previous block.
      content[content.length - 1].gemini_thought_signature ??= p.thoughtSignature;
    }
  }

  const finish = candidate?.finishReason;
  let stop_reason: string;
  if (data.promptFeedback?.blockReason || (finish && REFUSAL_FINISH_REASONS.has(finish))) stop_reason = "refusal";
  else if (content.some((b) => b.type === "tool_use")) stop_reason = "tool_use";
  else if (finish === "MAX_TOKENS") stop_reason = "max_tokens";
  else stop_reason = "end_turn";

  return {
    id: `msg_gemini_${randomUUID()}`,
    type: "message",
    role: "assistant",
    model,
    content,
    stop_reason,
    stop_sequence: null,
    usage: {
      input_tokens: data.usageMetadata?.promptTokenCount ?? 0,
      output_tokens: data.usageMetadata?.candidatesTokenCount ?? 0,
    },
  } as unknown as BetaMessage;
}

// ---- Provider -----------------------------------------------------------------------

export class GeminiProvider implements AIProvider {
  readonly mode = "live" as const;
  readonly label = "Gemini";
  readonly model: string;
  private readonly apiKey: string;

  constructor(opts?: { apiKey?: string; model?: string }) {
    const cfg = getAIConfig();
    this.model = opts?.model ?? cfg.geminiModel;
    this.apiKey = opts?.apiKey ?? cfg.geminiApiKey ?? "";
  }

  async createMessage(request: AIRequest): Promise<BetaMessage> {
    if (!this.apiKey) {
      throw new AIServiceError(503, "The AI assistant is not configured correctly. Please notify the organizers.");
    }
    const body = {
      systemInstruction: { parts: [{ text: request.system }] },
      contents: toGeminiContents(request.messages),
      tools: toGeminiTools(request.tools),
      toolConfig: { functionCallingConfig: { mode: "AUTO" } },
      generationConfig: { maxOutputTokens: 4096 },
    };

    // Combine the caller's abort signal with a per-request timeout.
    const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const signal = request.signal ? AbortSignal.any([request.signal, timeout]) : timeout;

    let res: Response;
    try {
      res = await fetch(`${GEMINI_ENDPOINT}/models/${encodeURIComponent(this.model)}:generateContent`, {
        method: "POST",
        // The key goes in a header (never the URL) so it cannot leak via logs of request URLs.
        headers: { "Content-Type": "application/json", "x-goog-api-key": this.apiKey },
        body: JSON.stringify(body),
        signal,
      });
    } catch (err) {
      if (signal.aborted) {
        throw new AIServiceError(504, "The AI assistant took too long to respond. Please try again.", { cause: err });
      }
      throw new AIServiceError(502, "Could not reach the AI service. Please try again.", { cause: err });
    }

    if (!res.ok) throw mapGeminiHttpError(res.status, await safeErrorStatus(res));

    let data: GeminiResponse;
    try {
      data = (await res.json()) as GeminiResponse;
    } catch (err) {
      throw new AIServiceError(502, "The AI service returned an unreadable response. Please try again.", { cause: err });
    }
    return fromGeminiResponse(data, this.model);
  }
}

/** Read only Google's machine-readable status code (e.g. "RESOURCE_EXHAUSTED"); never echo bodies to users. */
async function safeErrorStatus(res: Response): Promise<string | undefined> {
  try {
    const data = (await res.json()) as { error?: { status?: string } };
    return data.error?.status;
  } catch {
    return undefined;
  }
}

export function mapGeminiHttpError(status: number, googleStatus?: string): AIServiceError {
  const cause = new Error(`Gemini HTTP ${status}${googleStatus ? ` ${googleStatus}` : ""}`);
  if (status === 401 || status === 403 || googleStatus === "PERMISSION_DENIED" || googleStatus === "UNAUTHENTICATED") {
    return new AIServiceError(503, "The AI assistant is not configured correctly. Please notify the organizers.", { cause });
  }
  if (status === 429 || googleStatus === "RESOURCE_EXHAUSTED") {
    return new AIServiceError(429, "The AI assistant is very popular right now. Please wait a moment and retry.", { cause });
  }
  if (status === 404) {
    return new AIServiceError(503, "The configured AI model is unavailable. Please notify the organizers.", { cause });
  }
  if (status === 400) {
    return new AIServiceError(502, "The AI assistant could not process this conversation. Try clearing the chat.", { cause });
  }
  if (status === 504 || googleStatus === "DEADLINE_EXCEEDED") {
    return new AIServiceError(504, "The AI assistant took too long to respond. Please try again.", { cause });
  }
  return new AIServiceError(502, "The AI service is temporarily unavailable. Please try again shortly.", { cause });
}
