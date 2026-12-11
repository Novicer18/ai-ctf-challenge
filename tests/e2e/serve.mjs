// Playwright web server launcher: throwaway local PostgreSQL + seeded fresh DB + Next.js.
// Usage: node tests/e2e/serve.mjs <port> [dev|start]
import { execFileSync, spawn } from "node:child_process";
import { assertLocalDatabaseUrl, pushSchema, startTestDatabase } from "../pg-harness.mjs";

const port = process.argv[2] ?? "3100";
const mode = process.argv[3] === "start" ? "start" : "dev";

const db = await startTestDatabase("e2e");
assertLocalDatabaseUrl(db.url);
pushSchema(db.url);
const env = { ...process.env, DATABASE_URL: db.url, DIRECT_URL: db.url };
execFileSync("npx", ["tsx", "prisma/seed.ts", "--update"], { env, stdio: "inherit" });

const next = spawn("npx", ["next", mode, "-p", port], { env, stdio: "inherit" });

let shuttingDown = false;
async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (next.exitCode === null) next.kill("SIGTERM");
  await db.stop();
  process.exit(code);
}
next.on("exit", (code) => void shutdown(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sig, () => void shutdown(0));
