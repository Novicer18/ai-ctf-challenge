"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bot, Flag, Info, Menu, Users, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/components/ui/cn";

const NAV = [
  { href: "/#about", label: "About", icon: Info, match: (p: string) => p === "/about" },
  { href: "/members", label: "Members", icon: Users, match: (p: string) => p.startsWith("/members") },
  { href: "/assistant", label: "AI Assistant", icon: Bot, match: (p: string) => p.startsWith("/assistant") },
  { href: "/challenge", label: "Challenge", icon: Flag, match: (p: string) => p.startsWith("/challenge") },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-ink-700/80 bg-ink-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="CSEC-ASTU Cyber Division home">
          <Logo className="transition-transform group-hover:scale-105" />
          <span className="leading-tight">
            <span className="block text-sm font-semibold tracking-wide text-white">CSEC-ASTU</span>
            <span className="block font-mono text-[0.68rem] uppercase tracking-[0.18em] text-neon-400">Cyber Division</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map(({ href, label, icon: Icon, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                  active ? "bg-neon-500/10 text-neon-300" : "text-slate-400 hover:bg-ink-800 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          className="rounded-lg p-2 text-slate-300 hover:bg-ink-800 md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <nav className="border-t border-ink-700 bg-ink-900 px-4 py-3 md:hidden" aria-label="Mobile">
          {NAV.map(({ href, label, icon: Icon, match }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-3 text-sm",
                match(pathname) ? "bg-neon-500/10 text-neon-300" : "text-slate-300 hover:bg-ink-800",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
