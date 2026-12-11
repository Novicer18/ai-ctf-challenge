import { cn } from "@/components/ui/cn";

/** CSEC-ASTU logo placeholder: a shield with a terminal prompt. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn("h-9 w-9", className)}>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4ade80" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <path
        d="M20 2.5 34.5 8v11.2c0 9-6.1 15.6-14.5 18.3C11.6 34.8 5.5 28.2 5.5 19.2V8L20 2.5Z"
        fill="#0a1016"
        stroke="url(#logo-g)"
        strokeWidth="2"
      />
      <path d="m13 15.5 5 4.5-5 4.5" fill="none" stroke="#4ade80" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21 25h7" stroke="#22d3ee" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
