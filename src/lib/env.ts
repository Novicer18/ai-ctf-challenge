import "server-only";
import { randomBytes } from "node:crypto";

/**
 * Centralised, server-only configuration. Importing this module from a client
 * component fails the build (via "server-only"), which guarantees secrets such
 * as CTF_FLAG, ORGANIZER_PASSWORD and ANTHROPIC_API_KEY never reach a browser
 * bundle.
 */

const isProduction = process.env.NODE_ENV === "production";

let devSessionSecret: string | undefined;

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 32 && !secret.startsWith("replace-with")) return secret;
  if (isProduction && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("SESSION_SECRET must be set to at least 32 characters in production.");
  }
  // Development fallback: random per process (sessions reset on restart).
  devSessionSecret ??= randomBytes(32).toString("hex");
  return devSessionSecret;
}

export function getOrganizerPassword(): string | null {
  const pw = process.env.ORGANIZER_PASSWORD?.trim();
  if (!pw || pw.startsWith("change-me")) return null; // organizer area disabled
  return pw;
}

export function getEnvFlag(): string | null {
  return process.env.CTF_FLAG?.trim() || null;
}

export type ProviderSetting = "auto" | "anthropic" | "gemini" | "mock";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_GEMINI_FALLBACK_MODELS = "gemini-3.5-flash-lite,gemini-3.1-flash-lite";

/** Comma-separated GEMINI_FALLBACK_MODELS; unset = defaults, "off" = no switching. */
function geminiFallbackModels(primary: string): string[] {
  const raw = process.env.GEMINI_FALLBACK_MODELS?.trim() || DEFAULT_GEMINI_FALLBACK_MODELS;
  if (raw.toLowerCase() === "off") return [];
  return [...new Set(raw.split(",").map((m) => m.trim()).filter((m) => m && m !== primary))];
}

export function getAIConfig() {
  const provider = (process.env.AI_PROVIDER?.trim().toLowerCase() || "auto") as ProviderSetting;
  const effort = process.env.ANTHROPIC_EFFORT?.trim().toLowerCase() || undefined;
  const fallbacks = process.env.ANTHROPIC_FALLBACKS?.trim().toLowerCase() || "default";
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || undefined;
  const geminiModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return {
    provider: (["auto", "anthropic", "gemini", "mock"].includes(provider) ? provider : "auto") as ProviderSetting,
    hasApiKey: Boolean(process.env.ANTHROPIC_API_KEY?.trim() || process.env.ANTHROPIC_AUTH_TOKEN?.trim()),
    geminiApiKey,
    geminiModel,
    geminiFallbackModels: geminiFallbackModels(geminiModel),
    model: process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-5-5",
    effort: effort && ["low", "medium", "high", "xhigh", "max"].includes(effort) ? effort : undefined,
    fallbacks: fallbacks === "off" ? ("off" as const) : ("default" as const),
  };
}

export function trustProxy(): boolean {
  return process.env.TRUST_PROXY === "true";
}

export function cookieSecure(): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  return isProduction;
}
