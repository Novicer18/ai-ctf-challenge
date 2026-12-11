import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-28 text-center">
      <p className="font-mono text-sm text-neon-400">HTTP 404</p>
      <h1 className="mt-3 text-3xl font-semibold text-white">Nothing to exploit here</h1>
      <p className="mt-3 text-slate-400">This page does not exist. The interesting stuff is in the AI assistant.</p>
      <ButtonLink href="/" className="mt-8">
        Back to base
      </ButtonLink>
    </div>
  );
}
