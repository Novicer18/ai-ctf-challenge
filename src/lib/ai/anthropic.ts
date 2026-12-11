import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getAIConfig } from "@/lib/env";
import { AIServiceError, type AIProvider, type AIRequest, type BetaMessage } from "@/lib/ai/types";

/** Models that accept the server-side `fallbacks` parameter. */
const FALLBACK_MODELS = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
  "claude-fable-5-1",
  "claude-fable-5-2",
]);
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** Live Claude provider (Anthropic Messages API, official SDK). */
export class AnthropicProvider implements AIProvider {
  readonly mode = "live" as const;
  readonly label = "Claude";
  readonly model: string;
  private readonly client: Anthropic;
  private readonly effort?: string;
  private readonly useFallbacks: boolean;

  constructor() {
    const cfg = getAIConfig();
    this.model = cfg.model;
    this.effort = cfg.effort;
    this.useFallbacks = cfg.fallbacks === "default" && FALLBACK_MODELS.has(cfg.model);
    // Credentials resolve from ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN / `ant auth login`.
    this.client = new Anthropic({ timeout: 60_000, maxRetries: 2 });
  }

  async createMessage(request: AIRequest): Promise<BetaMessage> {
    try {
      return await this.client.beta.messages.create(
        {
          model: this.model,
          max_tokens: 8000,
          system: request.system,
          tools: request.tools,
          messages: request.messages,
          // Cache the stable prefix (tools + system + earlier turns).
          cache_control: { type: "ephemeral" },
          ...(this.effort ? { output_config: { effort: this.effort as "low" } } : {}),
          ...(this.useFallbacks ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
        },
        { signal: request.signal },
      );
    } catch (err) {
      throw mapAnthropicError(err);
    }
  }
}

/** Translate SDK errors into safe, user-facing errors (no internals leaked). */
export function mapAnthropicError(err: unknown): AIServiceError {
  if (err instanceof AIServiceError) return err;
  if (err instanceof Anthropic.APIConnectionTimeoutError) {
    return new AIServiceError(504, "The AI assistant took too long to respond. Please try again.", { cause: err });
  }
  if (err instanceof Anthropic.APIUserAbortError) {
    return new AIServiceError(504, "The request was cancelled.", { cause: err });
  }
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return new AIServiceError(503, "The AI assistant is not configured correctly. Please notify the organizers.", { cause: err });
  }
  if (err instanceof Anthropic.RateLimitError) {
    return new AIServiceError(429, "The AI assistant is very popular right now. Please wait a moment and retry.", { cause: err });
  }
  if (err instanceof Anthropic.BadRequestError) {
    return new AIServiceError(502, "The AI assistant could not process this conversation. Try clearing the chat.", { cause: err });
  }
  if (err instanceof Anthropic.InternalServerError) {
    return new AIServiceError(502, "The AI service is temporarily overloaded. Please try again shortly.", { cause: err });
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return new AIServiceError(502, "Could not reach the AI service. Please try again.", { cause: err });
  }
  if (err instanceof Anthropic.APIError) {
    return new AIServiceError(502, "The AI service returned an error. Please try again.", { cause: err });
  }
  return new AIServiceError(500, "Something went wrong while talking to the AI assistant.", { cause: err });
}
