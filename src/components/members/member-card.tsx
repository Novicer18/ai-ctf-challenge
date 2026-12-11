import { Crown, Hash } from "lucide-react";
import type { PublicMember } from "@/types/member";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";

const GRADIENTS = [
  "from-neon-500 to-emerald-700",
  "from-cyber-400 to-sky-700",
  "from-teal-400 to-cyan-700",
  "from-lime-400 to-green-700",
  "from-amber-300 to-orange-600",
];

export function MemberCard({ member, index }: { member: PublicMember; index: number }) {
  const isAdmin = member.role.toLowerCase().includes("admin");
  return (
    <article
      data-testid="member-card"
      className={cn(
        "panel group relative flex flex-col overflow-hidden p-6 transition-all duration-300 hover:-translate-y-0.5",
        isAdmin ? "hover:border-amber-400/40" : "hover:border-neon-500/40",
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "absolute -right-16 -top-16 h-40 w-40 rounded-full opacity-0 blur-3xl transition-opacity group-hover:opacity-100",
          isAdmin ? "bg-amber-400/10" : "bg-neon-500/10",
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-4">
          <span
            className={cn(
              "flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br text-xl font-bold text-ink-950 shadow-lg",
              GRADIENTS[index % GRADIENTS.length],
            )}
            aria-hidden="true"
          >
            {member.name.charAt(0)}
          </span>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              {member.name}
              {isAdmin && <Crown className="h-4 w-4 text-amber-300" aria-label="Administrator" />}
            </h2>
            <p className="flex items-center gap-1 font-mono text-xs text-slate-500">
              <Hash className="h-3 w-3" aria-hidden="true" />
              User ID <span className="text-cyber-300">{member.id}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <Badge tone={isAdmin ? "amber" : "neon"}>{member.role}</Badge>
      </div>

      <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-400">{member.biography}</p>

      <div className="mt-5 border-t border-ink-600/70 pt-4">
        <p className="font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">Interests</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {member.interests.map((i) => (
            <li key={i}>
              <Badge tone="slate">{i}</Badge>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
