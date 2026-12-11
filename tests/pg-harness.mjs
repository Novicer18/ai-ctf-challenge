// Throwaway PostgreSQL for automated tests.
//
// Tests delete and re-seed data, so they must NEVER run against a real database
// (e.g. Neon). This harness:
//   * starts a private `postgres` server in a temp directory on a free local port
//     (needs PostgreSQL server binaries: /usr/lib/postgresql/<ver>/bin, or PG_BIN), or
//   * uses TEST_DATABASE_ADMIN_URL if set (must be localhost), creating a fresh database,
// and refuses any non-local URL.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

export function assertLocalDatabaseUrl(url) {
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error("Test database URL is not a valid URL");
  }
  if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(host)) {
    throw new Error(`Refusing to run tests against non-local database host "${host}". Tests must never touch a real database.`);
  }
}

function findPgBin() {
  if (process.env.PG_BIN && existsSync(path.join(process.env.PG_BIN, "postgres"))) return process.env.PG_BIN;
  const root = "/usr/lib/postgresql";
  if (existsSync(root)) {
    const versions = readdirSync(root).filter((v) => existsSync(path.join(root, v, "bin", "postgres")));
    versions.sort((a, b) => Number(b) - Number(a));
    if (versions[0]) return path.join(root, versions[0], "bin");
  }
  try {
    return execFileSync("pg_config", ["--bindir"], { encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForReady(bin, port, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      execFileSync(path.join(bin, "pg_isready"), ["-h", "127.0.0.1", "-p", String(port), "-q"], { stdio: "ignore" });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  throw new Error("Temporary PostgreSQL did not become ready in time");
}

function psql(adminUrl, sql) {
  execFileSync("psql", [adminUrl, "-XAqc", sql], { stdio: "pipe" });
}

/**
 * Start (or attach to) a local PostgreSQL and create a fresh, uniquely named database.
 * Returns { url, stop, pid?, dir? }.
 */
export async function startTestDatabase(label = "test") {
  const dbName = `csec_${label}_${process.pid}_${Date.now()}`.replace(/[^a-z0-9_]/gi, "_").toLowerCase();

  if (process.env.TEST_DATABASE_ADMIN_URL) {
    const admin = process.env.TEST_DATABASE_ADMIN_URL;
    assertLocalDatabaseUrl(admin);
    psql(admin, `CREATE DATABASE "${dbName}"`);
    const u = new URL(admin);
    u.pathname = `/${dbName}`;
    return {
      url: u.toString(),
      stop: async () => psql(admin, `DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`),
    };
  }

  const bin = findPgBin();
  if (!bin) {
    throw new Error(
      "No PostgreSQL server binaries found for tests. Install PostgreSQL (postgresql package) or set TEST_DATABASE_ADMIN_URL to a local server.",
    );
  }
  const dir = mkdtempSync(path.join(os.tmpdir(), "csec-pg-"));
  const data = path.join(dir, "data");
  execFileSync(path.join(bin, "initdb"), ["-D", data, "-U", "postgres", "-A", "trust", "--no-sync", "-E", "UTF8"], { stdio: "pipe" });
  const port = await freePort();
  // Run postgres as a direct child (same process group) so it dies with the test runner.
  const child = spawn(
    path.join(bin, "postgres"),
    ["-D", data, "-p", String(port), "-k", dir, "-c", "listen_addresses=127.0.0.1", "-c", "fsync=off", "-c", "full_page_writes=off"],
    { stdio: "ignore" },
  );
  await waitForReady(bin, port);
  const admin = `postgresql://postgres@127.0.0.1:${port}/postgres`;
  psql(admin, `CREATE DATABASE "${dbName}"`);

  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    child.kill("SIGINT"); // fast shutdown
    await new Promise((r) => {
      if (child.exitCode !== null) return r();
      child.once("exit", r);
      setTimeout(r, 5000);
    });
    rmSync(dir, { recursive: true, force: true });
  };
  return { url: `postgresql://postgres@127.0.0.1:${port}/${dbName}`, stop, pid: child.pid, dir };
}

/** Apply the Prisma schema to a fresh test database (no reset involved: the DB is brand new). */
export function pushSchema(url) {
  assertLocalDatabaseUrl(url);
  execFileSync("npx", ["prisma", "db", "push", "--skip-generate"], {
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
    stdio: "pipe",
  });
}
