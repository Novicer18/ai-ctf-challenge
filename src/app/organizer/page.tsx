import type { Metadata } from "next";
import { OrganizerDashboard } from "@/components/organizer/organizer-dashboard";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = { title: "Organizer", robots: { index: false, follow: false } };

export default function OrganizerPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <SectionHeading eyebrow="organizer console" title="Challenge Configuration" description="Manage the flag, sessions and statistics for this CTF instance." />
      <div className="mt-10">
        <OrganizerDashboard />
      </div>
    </div>
  );
}
