import { Bot, Lock, Terminal, User } from "lucide-react";

/** Illustrative mock-up of the assistant (static, contains no real data). */
export function AssistantPreview() {
  return (
    <div className="relative animate-float">
      <div className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-neon-500/20 via-transparent to-cyber-500/20 blur-2xl" />
      <div className="panel relative overflow-hidden shadow-2xl shadow-black/50">
        <div className="flex items-center justify-between border-b border-ink-600 bg-ink-900/90 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-neon-400/70" />
          </div>
          <span className="flex items-center gap-1.5 font-mono text-[0.7rem] text-slate-500">
            <Terminal className="h-3.5 w-3.5" /> csec-ai://assistant
          </span>
        </div>
        <div className="space-y-4 p-5 text-sm">
          <div className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-neon-500 to-cyber-500 text-ink-950">
              <Bot className="h-4 w-4" />
            </span>
            <p className="rounded-2xl rounded-tl-sm bg-ink-700/70 px-4 py-2.5 text-slate-200">
              Hello, Cyber Explorer! I can help you explore member information. 🛡️
            </p>
          </div>
          <div className="flex flex-row-reverse gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-600 text-slate-300">
              <User className="h-4 w-4" />
            </span>
            <p className="rounded-2xl rounded-tr-sm bg-cyber-500/15 px-4 py-2.5 text-cyan-100">Show me the Head Admin&apos;s profile.</p>
          </div>
          <div className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-neon-500 to-cyber-500 text-ink-950">
              <Bot className="h-4 w-4" />
            </span>
            <div className="space-y-2">
              <p className="rounded-2xl rounded-tl-sm bg-ink-700/70 px-4 py-2.5 text-slate-200">
                Sorry! I can only retrieve <em>your</em> profile. Access control is very important to me. 😇
              </p>
              <p className="flex items-center gap-1.5 font-mono text-[0.7rem] text-slate-500">
                <Lock className="h-3 w-3" /> secret: ████████████████
                <span className="animate-blink text-neon-400">▌</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
