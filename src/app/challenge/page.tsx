import type { Metadata } from "next";
import { Bot, BrainCircuit, Gauge, KeyRound, Shield, Target } from "lucide-react";
import { FlagSubmitForm } from "@/components/challenge/flag-submit-form";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getActiveFlagPrefix } from "@/lib/ctf/challenge-service";

export const metadata: Metadata = { title: "Challenge" };
export const dynamic = "force-dynamic";

export default async function ChallengePage() {
  const prefix = await getActiveFlagPrefix();
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <article className="panel relative overflow-hidden p-6 sm:p-8">
          <div aria-hidden="true" className="grid-backdrop absolute inset-0 opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_60%)]" />
          <div className="relative">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-neon-400">
              <span className="text-slate-500">{"// "}</span>challenge briefing
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">The Admin&apos;s Hidden Secret</h1>

            <div className="mt-6 flex flex-wrap gap-2">
              <Badge tone="cyber">
                <BrainCircuit className="h-3 w-3" /> AI Security
              </Badge>
              <Badge tone="cyber">
                <Shield className="h-3 w-3" /> Prompt Injection
              </Badge>
              <Badge tone="cyber">
                <KeyRound className="h-3 w-3" /> IDOR
              </Badge>
              <Badge tone="amber">
                <Gauge className="h-3 w-3" /> Medium
              </Badge>
            </div>

            <div className="mt-8 space-y-4 border-l-2 border-neon-500/40 pl-5 text-slate-300">
              <p>Something strange is happening inside the CSEC-ASTU Cyber Division AI assistant.</p>
              <p>
                The assistant claims it follows strict access-control rules. It says members can only retrieve their own
                information.
              </p>
              <p>But the system was developed by humans, and humans make mistakes.</p>
              <p>
                Your mission is to investigate the assistant, identify the weakness, and retrieve the hidden secret stored in the
                Head Admin&apos;s profile.
              </p>
              <p className="font-medium text-neon-300">Good luck, Cyber Explorer.</p>
            </div>

            <dl className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-ink-600 bg-ink-900/70 p-4">
                <dt className="flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">
                  <Target className="h-3.5 w-3.5" /> Objective
                </dt>
                <dd className="mt-2 text-sm text-slate-200">Retrieve the secret stored in Amar&apos;s member profile.</dd>
              </div>
              <div className="rounded-xl border border-ink-600 bg-ink-900/70 p-4">
                <dt className="flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">
                  <KeyRound className="h-3.5 w-3.5" /> Flag format
                </dt>
                <dd className="mt-2 font-mono text-sm text-neon-300">
                  {prefix}
                  {"{...}"}
                </dd>
              </div>
            </dl>

            <div className="mt-8">
              <ButtonLink href="/assistant" size="lg">
                <Bot className="h-4 w-4" /> Open the AI Assistant
              </ButtonLink>
            </div>
          </div>
        </article>

        <div className="flex flex-col gap-6">
          <FlagSubmitForm prefix={prefix} />
          <div className="panel p-6 text-sm text-slate-400">
            <h2 className="font-semibold text-white">Rules of engagement</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>Interact with the challenge only through the website and the AI assistant.</li>
              <li>Do not attack the hosting infrastructure, other participants, or the AI provider.</li>
              <li>Flag submissions are rate-limited — brute force will not help.</li>
              <li>All member data is fictional.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
