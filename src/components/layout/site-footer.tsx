import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-ink-700/80 bg-ink-950">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between">
        <p className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400/80" aria-hidden="true" />
          {/* <span>
            Educational CTF environment. This application is <strong className="text-slate-400">intentionally vulnerable</strong>{" "}
            and contains only fictional data. Deploy only in an authorized, isolated setting.
          </span> */}
        </p>
        <div className="flex items-center gap-4 font-mono text-xs">
          <span className="whitespace-nowrap">© {new Date().getFullYear()} CSEC-ASTU Cyber Division</span>
          <Link href="/organizer" className="text-slate-600 hover:text-slate-400">
            organizer
          </Link>
        </div>
      </div>
    </footer>
  );
}
