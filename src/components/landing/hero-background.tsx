/** Decorative, CSS-only animated backdrop (respects prefers-reduced-motion). */
export function HeroBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="grid-backdrop absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="absolute -left-40 top-10 h-96 w-96 rounded-full bg-neon-500/15 blur-3xl" />
      <div className="absolute -right-32 top-40 h-[28rem] w-[28rem] rounded-full bg-cyber-500/15 blur-3xl" />
      <div className="absolute inset-x-0 top-0 h-40 animate-scan bg-gradient-to-b from-transparent via-neon-400/[0.06] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-ink-950 to-transparent" />
    </div>
  );
}
