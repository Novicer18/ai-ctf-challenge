import type {
  BetaMessage,
  BetaMessageParam,
  BetaTool,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";

export type { BetaMessage, BetaMessageParam, BetaTool };

export interface AIRequest {
  system: string;
  tools: BetaTool[];
  messages: BetaMessageParam[];
  signal?: AbortSignal;
}

/** Abstraction over the model so tests and offline demos can use a mock. */
export interface AIProvider {
  readonly mode: "live" | "mock";
  /** Human-readable engine name shown in the UI: "Claude", "Gemini" or "Mock". */
  readonly label: string;
  readonly model: string;
  createMessage(request: AIRequest): Promise<BetaMessage>;
}

/** Safe, user-presentable AI failure. Never carries stack traces or secrets. */
export class AIServiceError extends Error {
  constructor(
    public readonly status: number,
    public readonly publicMessage: string,
    options?: { cause?: unknown },
  ) {
    super(publicMessage, options);
    this.name = "AIServiceError";
  }
}
