"use client";

export interface SessionInfo {
  user: { id: string; name: string; role: string };
  ai: { mode: "live" | "mock"; provider: string; model: string };
  challenge: { solved: boolean; solvedAt: string | null; attempts: number };
}

let pending: Promise<SessionInfo> | null = null;

/**
 * Fetch (and if needed create) the participant session exactly once per page
 * load, even when React StrictMode runs effects twice in development.
 */
export function loadSession(): Promise<SessionInfo> {
  pending ??= fetch("/api/session", { cache: "no-store" }).then(async (r) => {
    if (!r.ok) {
      pending = null;
      throw new Error("session unavailable");
    }
    const info = (await r.json()) as SessionInfo;
    // Only dedupe near-simultaneous calls; later navigations refetch fresh status.
    setTimeout(() => (pending = null), 2000);
    return info;
  });
  return pending;
}
