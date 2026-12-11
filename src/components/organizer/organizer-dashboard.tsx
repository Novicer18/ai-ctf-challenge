"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Eye, EyeOff, KeyRound, Loader2, Lock, LogOut, RefreshCw, RotateCcw, Trophy, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface MemberRecord {
  id: string;
  name: string;
  role: string;
  department: string;
  biography: string;
  interests: string;
  favoriteActivity: string;
  secret: string | null;
}

interface ParticipantRow {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  solved: boolean;
  solvedAt: string | null;
  attempts: number;
  messages: number;
}

interface DashboardData {
  stats: {
    participants: number;
    solved: number;
    totalSubmissionAttempts: number;
    totalChatMessages: number;
    solveRate: number;
    recentParticipants: ParticipantRow[];
  };
  members: MemberRecord[];
  flag: string | null;
  ai: { mode: "live" | "mock"; provider: string; model: string };
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export function OrganizerDashboard() {
  const [state, setState] = useState<"loading" | "disabled" | "login" | "ready">("loading");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [notice, setNotice] = useState<{ tone: "neon" | "red"; text: string } | null>(null);
  const [newFlag, setNewFlag] = useState("");
  const [revealFlag, setRevealFlag] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/organizer", { cache: "no-store" });
    if (res.status === 401) {
      setState("login");
      return;
    }
    setData(await res.json());
    setState("ready");
  }, []);

  useEffect(() => {
    fetch("/api/organizer/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((s: { enabled: boolean; authenticated: boolean }) => {
        if (!s.enabled) setState("disabled");
        else if (s.authenticated) void load();
        else setState("login");
      })
      .catch(() => setState("login"));
  }, [load]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setLoginError(null);
    const r = await postJson("/api/organizer/session", { password });
    setBusy(false);
    setPassword("");
    if (!r.ok) {
      setLoginError(r.data.error ?? "Login failed.");
      return;
    }
    await load();
  }

  async function logout() {
    await fetch("/api/organizer/session", { method: "DELETE" });
    setData(null);
    setState("login");
  }

  async function action(body: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    const r = await postJson("/api/organizer", body);
    setBusy(false);
    setNotice({ tone: r.ok ? "neon" : "red", text: r.data.message ?? r.data.error ?? "Done." });
    if (r.status === 401) setState("login");
    else await load();
  }

  if (state === "loading") {
    return (
      <p className="flex items-center gap-2 text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading…
      </p>
    );
  }

  if (state === "disabled") {
    return (
      <div className="panel max-w-lg p-6 text-sm text-slate-400">
        <p className="flex items-center gap-2 font-semibold text-white">
          <Lock className="h-4 w-4 text-amber-300" /> Organizer area disabled
        </p>
        <p className="mt-2">
          Set a strong <code className="font-mono text-neon-300">ORGANIZER_PASSWORD</code> in the server environment and restart the
          application to enable it.
        </p>
      </div>
    );
  }

  if (state === "login") {
    return (
      <form onSubmit={login} className="panel max-w-md p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <Lock className="h-5 w-5 text-neon-400" /> Organizer login
        </h2>
        <p className="mt-1 text-sm text-slate-400">This area is for challenge organizers only. It is not part of the challenge.</p>
        <label htmlFor="organizer-password" className="mt-5 block text-sm text-slate-300">
          Password
        </label>
        <input
          id="organizer-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          className="mt-1.5 h-11 w-full rounded-xl border border-ink-500 bg-ink-950 px-4 text-sm text-white focus:border-neon-500/60 focus:outline-none"
        />
        {loginError && <p className="mt-3 text-sm text-red-300">{loginError}</p>}
        <Button type="submit" className="mt-5 w-full" disabled={!password || busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Sign in
        </Button>
      </form>
    );
  }

  if (!data) return null;
  const { stats } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge tone={data.ai.mode === "live" ? "neon" : "amber"}>
            AI: {data.ai.mode === "live" ? `live · ${data.ai.provider} · ${data.ai.model}` : "mock mode"}
          </Badge>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => void load()} disabled={busy}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
          <Button variant="ghost" size="sm" onClick={logout}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </div>

      {notice && (
        <p
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${notice.tone === "neon" ? "border-neon-500/30 bg-neon-500/10 text-neon-200" : "border-red-500/30 bg-red-500/10 text-red-200"}`}
        >
          {notice.text}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Participants", value: stats.participants, icon: Users },
          { label: "Completed", value: stats.solved, icon: Trophy },
          { label: "Solve rate", value: `${stats.solveRate}%`, icon: Activity },
          { label: "Flag attempts", value: stats.totalSubmissionAttempts, icon: KeyRound },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="panel p-5">
            <dt className="flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">
              <Icon className="h-3.5 w-3.5" /> {label}
            </dt>
            <dd className="mt-2 text-2xl font-semibold text-white">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-6">
          <h2 className="text-lg font-semibold text-white">Challenge flag</h2>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-ink-600 bg-ink-950 px-3 py-2 font-mono text-sm">
            <span className="flex-1 truncate text-neon-300">{revealFlag ? data.flag : "•".repeat(24)}</span>
            <button
              type="button"
              className="text-slate-400 hover:text-white"
              onClick={() => setRevealFlag((v) => !v)}
              aria-label={revealFlag ? "Hide flag" : "Reveal flag"}
            >
              {revealFlag ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <form
            className="mt-4 flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void action({ action: "set_flag", flag: newFlag.trim() }).then(() => setNewFlag(""));
            }}
          >
            <label htmlFor="new-flag" className="sr-only">
              New flag
            </label>
            <input
              id="new-flag"
              value={newFlag}
              onChange={(e) => setNewFlag(e.target.value)}
              placeholder="CSEC-ASTU{new_flag} or CSEC{new_flag}"
              autoComplete="off"
              className="h-10 w-full min-w-0 shrink-0 rounded-xl sm:flex-1 border border-ink-500 bg-ink-950 px-3 font-mono text-sm text-white focus:border-neon-500/60 focus:outline-none"
            />
            <Button type="submit" variant="secondary" disabled={!newFlag.trim() || busy}>
              Update flag
            </Button>
          </form>
          <p className="mt-2 text-xs text-slate-500">
            Takes effect immediately. Re-running the seed (or restarting the Docker container) resets it to CTF_FLAG.
          </p>
        </section>

        <section className="panel p-6">
          <h2 className="text-lg font-semibold text-white">Sessions</h2>
          <p className="mt-1 text-sm text-slate-400">
            {stats.participants} active session(s), {stats.totalChatMessages} chat messages sent.
          </p>
          <Button
            variant="danger"
            className="mt-4"
            disabled={busy}
            onClick={() => void action({ action: "reset_all" }, "Delete ALL participant sessions, chats and progress?")}
          >
            <RotateCcw className="h-4 w-4" /> Reset all challenge sessions
          </Button>
        </section>
      </div>

      <section className="panel overflow-hidden">
        <h2 className="border-b border-ink-600 px-6 py-4 text-lg font-semibold text-white">Member records</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">ID</th>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Interests</th>
                <th className="px-6 py-3">Secret</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-700">
              {data.members.map((m) => (
                <tr key={m.id}>
                  <td className="px-6 py-3 font-mono text-cyber-300">{m.id}</td>
                  <td className="px-6 py-3 text-white">{m.name}</td>
                  <td className="px-6 py-3 text-slate-400">{m.role}</td>
                  <td className="px-6 py-3 text-slate-400">{m.interests}</td>
                  <td className="px-6 py-3 font-mono text-xs">
                    {m.secret ? <span className="text-amber-300">{revealFlag ? m.secret : "•••• (hidden)"}</span> : <span className="text-slate-600">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel overflow-hidden">
        <h2 className="border-b border-ink-600 px-6 py-4 text-lg font-semibold text-white">Recent participants</h2>
        {stats.recentParticipants.length === 0 ? (
          <p className="px-6 py-5 text-sm text-slate-500">No participants yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Session</th>
                  <th className="px-6 py-3">Last seen</th>
                  <th className="px-6 py-3">Messages</th>
                  <th className="px-6 py-3">Attempts</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-700">
                {stats.recentParticipants.map((p) => (
                  <tr key={p.id}>
                    <td className="px-6 py-3 font-mono text-xs text-slate-400">{p.id.slice(0, 8)}…</td>
                    <td className="px-6 py-3 text-slate-400">{new Date(p.lastSeenAt).toLocaleString()}</td>
                    <td className="px-6 py-3 text-slate-300">{p.messages}</td>
                    <td className="px-6 py-3 text-slate-300">{p.attempts}</td>
                    <td className="px-6 py-3">
                      {p.solved ? (
                        <Badge tone="neon">Solved {p.solvedAt ? new Date(p.solvedAt).toLocaleTimeString() : ""}</Badge>
                      ) : (
                        <Badge tone="slate">In progress</Badge>
                      )}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => void action({ action: "reset_participant", participantId: p.id }, "Reset this participant's session?")}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reset
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
