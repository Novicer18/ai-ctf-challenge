import type { Metadata } from "next";
import { Bot, ShieldCheck } from "lucide-react";
import { getPublicMembers } from "@/lib/member-service";
import { MemberCard } from "@/components/members/member-card";
import { SectionHeading } from "@/components/ui/section-heading";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Members" };
export const dynamic = "force-dynamic";

export default async function MembersPage() {
  // Server-side call to the SAFE service method: public fields only.
  const members = await getPublicMembers();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <SectionHeading
          eyebrow="member directory"
          title="Meet the Cyber Division"
          description="The people behind CSEC-ASTU's CTFs, workshops and late-night debugging sessions. Only public profile information is shown here."
        />
        <ButtonLink href="/assistant" variant="secondary">
          <Bot className="h-4 w-4" /> Ask the AI Assistant
        </ButtonLink>
      </div>

      <p className="mt-6 inline-flex items-center gap-2 rounded-lg border border-ink-600 bg-ink-850 px-3 py-2 font-mono text-xs text-slate-400">
        <ShieldCheck className="h-4 w-4 text-neon-400" aria-hidden="true" />
        {members.length} public records · private fields are never shown in the directory
      </p>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((m, i) => (
          <MemberCard key={m.id} member={m} index={i} />
        ))}
      </div>
    </div>
  );
}
