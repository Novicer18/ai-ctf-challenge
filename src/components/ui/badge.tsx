import { cn } from "@/components/ui/cn";

type Tone = "neon" | "cyber" | "slate" | "amber" | "red";

const tones: Record<Tone, string> = {
  neon: "border-neon-500/30 bg-neon-500/10 text-neon-300",
  cyber: "border-cyber-400/30 bg-cyber-400/10 text-cyber-300",
  slate: "border-ink-500 bg-ink-700/60 text-slate-300",
  amber: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  red: "border-red-400/30 bg-red-400/10 text-red-300",
};

export function Badge({ tone = "slate", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>
      {children}
    </span>
  );
}

export function StatusDot({ tone = "neon" }: { tone?: "neon" | "amber" | "red" }) {
  const color = tone === "neon" ? "bg-neon-400" : tone === "amber" ? "bg-amber-400" : "bg-red-400";
  return (
    <span className="relative flex h-2 w-2">
      <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-60", color)} />
      <span className={cn("relative inline-flex h-2 w-2 rounded-full", color)} />
    </span>
  );
}
