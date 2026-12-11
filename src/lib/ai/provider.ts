import "server-only";
import { getAIConfig } from "@/lib/env";
import type { AIProvider } from "@/lib/ai/types";
import { AnthropicProvider } from "@/lib/ai/anthropic";
import { GeminiProvider } from "@/lib/ai/gemini";
import { MockAIProvider } from "@/lib/ai/mock-provider";

/**
 * Chooses the AI engine from AI_PROVIDER:
 *   anthropic → Claude (ANTHROPIC_API_KEY / `ant auth login`)
 *   gemini    → Google Gemini (GEMINI_API_KEY from Google AI Studio)
 *   mock      → deterministic offline assistant
 *   auto      → Claude if an Anthropic key is set, else Gemini if a Gemini key
 *               is set, else mock.
 */

let override: AIProvider | null = null;
let cached: AIProvider | null = null;

/** Tests can inject a scripted provider. */
export function setAIProviderForTesting(provider: AIProvider | null): void {
  override = provider;
  cached = null;
}

export function getAIProvider(): AIProvider {
  if (override) return override;
  if (cached) return cached;
  const cfg = getAIConfig();
  let choice = cfg.provider;
  if (choice === "auto") choice = cfg.hasApiKey ? "anthropic" : cfg.geminiApiKey ? "gemini" : "mock";
  cached = choice === "anthropic" ? new AnthropicProvider() : choice === "gemini" ? new GeminiProvider() : new MockAIProvider();
  return cached;
}

export interface AIModeInfo {
  mode: "live" | "mock";
  provider: string;
  model: string;
}

export function describeAIMode(): AIModeInfo {
  const p = getAIProvider();
  return { mode: p.mode, provider: p.label, model: p.mode === "live" ? p.model : "mock-assistant" };
}
