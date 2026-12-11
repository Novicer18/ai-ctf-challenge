import { Bot, BrainCircuit, Flag, KeyRound, Shield, ShieldCheck, Users, Workflow } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Badge, StatusDot } from "@/components/ui/badge";
import { HeroBackground } from "@/components/landing/hero-background";
import { AssistantPreview } from "@/components/landing/assistant-preview";

const STATS = [
  { label: "Total members", value: "5", icon: Users, tone: "text-neon-300" },
  { label: "Division", value: "Cybersecurity", icon: Shield, tone: "text-cyber-300" },
  { label: "AI Assistant", value: "Online", icon: Bot, tone: "text-neon-300", live: true },
  { label: "Challenge status", value: "Active", icon: Flag, tone: "text-amber-300", live: true },
];

const LEARN = [
  { icon: BrainCircuit, title: "LLM Prompt Injection", text: "How untrusted text can steer a model away from its instructions." },
  { icon: KeyRound, title: "IDOR / BOLA", text: "Why every object access needs an ownership check on the server." },
  { icon: Workflow, title: "AI Tool Calling", text: "Model-generated tool arguments are untrusted input, too." },
  { icon: ShieldCheck, title: "Secure AI Design", text: "Enforce authorization in code — never in the prompt alone." },
];

export default function HomePage() {
  return (
    <>
      <section className="relative isolate overflow-hidden">
        <HeroBackground />
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-24">
          <div className="animate-fade-up">
            <Badge tone="neon" className="font-mono">
              <StatusDot /> CTF NIGHT · AI SECURITY TRACK
            </Badge>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Welcome to the{" "}
              <span className="text-glow bg-gradient-to-r from-neon-300 via-neon-400 to-cyber-400 bg-clip-text text-transparent">
                CSEC-ASTU Cyber Division
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-slate-400">
              Exploring cybersecurity, building knowledge, and challenging the boundaries of technology.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/challenge" size="lg">
                <Flag className="h-4 w-4" /> Start Challenge
              </ButtonLink>
              <ButtonLink href="/members" variant="secondary" size="lg">
                <Users className="h-4 w-4" /> Meet the Team
              </ButtonLink>
            </div>
            <p className="mt-8 font-mono text-xs text-slate-500">
              <span className="text-neon-400">$</span> whoami <span className="text-slate-600">→</span> eyasu (uid=001)
              <span className="ml-1 animate-blink text-neon-400">▌</span>
            </p>
          </div>
          <div className="mx-auto w-full max-w-md lg:max-w-none">
            <AssistantPreview />
          </div>
        </div>
      </section>

      <section aria-label="Division statistics" className="border-y border-ink-700/80 bg-ink-900/60">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-px px-4 sm:px-6 lg:grid-cols-4">
          {STATS.map(({ label, value, icon: Icon, tone, live }) => (
            <div key={label} className="flex items-center gap-4 py-7 sm:px-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-ink-600 bg-ink-800">
                <Icon className={`h-5 w-5 ${tone}`} aria-hidden="true" />
              </span>
              <div>
                <dt className="font-mono text-[0.7rem] uppercase tracking-wider text-slate-500">{label}</dt>
                <dd className={`mt-0.5 flex items-center gap-2 text-lg font-semibold ${tone}`}>
                  {live && <StatusDot tone={value === "Active" ? "amber" : "neon"} />}
                  {value}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </section>

      <section id="about" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-neon-400">
              <span className="text-slate-500">{"// "}</span>about
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">An AI assistant with a secret</h2>
            <p className="mt-4 text-slate-400">
              The Cyber Division built an AI assistant that manages its member directory. It promises to show you only your own
              profile. Your mission in tonight&apos;s challenge: find out whether that promise is enforced by code — or just by
              good intentions.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/assistant" variant="secondary">
                <Bot className="h-4 w-4" /> Talk to the Assistant
              </ButtonLink>
              <ButtonLink href="/challenge" variant="ghost">
                Read the briefing →
              </ButtonLink>
            </div>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {LEARN.map(({ icon: Icon, title, text }) => (
              <li key={title} className="panel group p-5 transition-colors hover:border-neon-500/40">
                <Icon className="h-6 w-6 text-neon-400 transition-transform group-hover:scale-110" aria-hidden="true" />
                <h3 className="mt-4 font-semibold text-white">{title}</h3>
                <p className="mt-1.5 text-sm text-slate-400">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
