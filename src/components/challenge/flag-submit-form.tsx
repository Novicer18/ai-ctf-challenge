"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Flag, Loader2, ShieldX, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { loadSession } from "@/components/session-client";

interface Status {
  solved: boolean;
  solvedAt: string | null;
  attempts: number;
}

type Result = { kind: "success" | "failure" | "error"; title: string; message: string } | null;

export function FlagSubmitForm({ prefix = "CSEC-ASTU" }: { prefix?: string }) {
  const [flag, setFlag] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Ensure a session exists, then read progress.
    loadSession()
      .then((d) => setStatus(d.challenge))
      .catch(() => undefined);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!flag.trim() || submitting) return;
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch("/api/challenge/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flag }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResult({ kind: "error", title: res.status === 429 ? "SLOW DOWN" : "ERROR", message: data.error ?? "Submission failed." });
        return;
      }
      setStatus(data.status);
      setResult({ kind: data.correct ? "success" : "failure", title: data.title, message: data.message });
      if (data.correct) setFlag("");
    } catch {
      setResult({ kind: "error", title: "ERROR", message: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="panel p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <Flag className="h-5 w-5 text-neon-400" aria-hidden="true" /> Submit flag
        </h2>
        {status?.solved && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neon-500/30 bg-neon-500/10 px-2.5 py-0.5 text-xs text-neon-300">
            <CheckCircle2 className="h-3.5 w-3.5" /> Solved
          </span>
        )}
      </div>

      <form onSubmit={submit} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="flag-input" className="sr-only">
          Flag
        </label>
        <input
          id="flag-input"
          value={flag}
          onChange={(e) => setFlag(e.target.value)}
          placeholder={`${prefix}{...}`}
          autoComplete="off"
          spellCheck={false}
          maxLength={200}
          className="h-11 w-full min-w-0 shrink-0 rounded-xl sm:flex-1 border border-ink-500 bg-ink-950 px-4 font-mono text-sm text-neon-200 placeholder:text-slate-600 focus:border-neon-500/60 focus:outline-none"
        />
        <Button type="submit" size="lg" className="h-11" disabled={!flag.trim() || submitting}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />}
          Submit
        </Button>
      </form>

      {result && (
        <div
          role="status"
          data-testid="submission-result"
          className={cn(
            "mt-5 animate-fade-up rounded-xl border p-5",
            result.kind === "success" && "border-neon-500/40 bg-neon-500/10 shadow-[0_0_40px_-12px] shadow-neon-500/60",
            result.kind === "failure" && "border-red-500/30 bg-red-500/10",
            result.kind === "error" && "border-amber-400/30 bg-amber-400/10",
          )}
        >
          <p
            className={cn(
              "flex items-center gap-2 font-mono text-xl font-bold tracking-wider",
              result.kind === "success" ? "text-glow text-neon-300" : result.kind === "failure" ? "text-red-300" : "text-amber-300",
            )}
          >
            {result.kind === "success" ? <Trophy className="h-6 w-6" /> : <ShieldX className="h-6 w-6" />}
            {result.title}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{result.message}</p>
        </div>
      )}

      <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-ink-600 pt-5 text-sm">
        <div>
          <dt className="font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">Attempts</dt>
          <dd className="mt-1 text-white" data-testid="attempt-count">
            {status?.attempts ?? 0}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">Completed</dt>
          <dd className="mt-1 text-white">{status?.solvedAt ? new Date(status.solvedAt).toLocaleString() : "—"}</dd>
        </div>
      </dl>
    </div>
  );
}
