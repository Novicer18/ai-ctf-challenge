/**
 * Seeds the five fictional CSEC-ASTU member profiles - check first, never
 * blindly overwrite.
 *
 *   npm run db:seed                      create missing members only; report (but
 *                                        do not change) existing rows that differ
 *   npm run db:seed -- --update-flag     also set the Head Admin's secret to CTF_FLAG
 *   npm run db:seed -- --update          overwrite differing member rows (incl. flag)
 *
 * The same switches can be given as SEED_MODE=update-flag | update (used by the
 * Docker entrypoint). The flag value itself is never printed.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { MEMBER_SEEDS, HEAD_ADMIN_ID } from "../src/lib/members-data";
import { isValidFlagFormat } from "../src/lib/ctf/flag-format";

export type SeedMode = "create-only" | "update-flag" | "update";

export interface SeedReport {
  created: string[];
  unchanged: string[];
  updated: string[];
  /** Existing rows that differ from the seed data but were left untouched. */
  skipped: Array<{ id: string; fields: string[] }>;
}

const FIELDS = ["name", "role", "department", "biography", "interests", "favoriteActivity", "secret"] as const;

function desiredRow(id: string, flag: string) {
  const m = MEMBER_SEEDS.find((s) => s.id === id)!;
  return {
    name: m.name,
    role: m.role,
    department: m.department,
    biography: m.biography,
    interests: m.interests.join(", "),
    favoriteActivity: m.favoriteActivity,
    secret: m.id === HEAD_ADMIN_ID ? flag : null,
  };
}

export async function seedMembers(prisma: PrismaClient, flag: string, mode: SeedMode = "update"): Promise<SeedReport> {
  const report: SeedReport = { created: [], unchanged: [], updated: [], skipped: [] };
  const existing = new Map((await prisma.member.findMany()).map((r) => [r.id, r]));

  for (const seed of MEMBER_SEEDS) {
    const want = desiredRow(seed.id, flag);
    const have = existing.get(seed.id);
    if (!have) {
      await prisma.member.create({ data: { id: seed.id, ...want } });
      report.created.push(seed.id);
      continue;
    }
    const diff = FIELDS.filter((f) => have[f] !== want[f]);
    if (diff.length === 0) {
      report.unchanged.push(seed.id);
      continue;
    }
    if (mode === "update") {
      await prisma.member.update({ where: { id: seed.id }, data: want });
      report.updated.push(seed.id);
    } else if (mode === "update-flag" && seed.id === HEAD_ADMIN_ID && diff.length === 1 && diff[0] === "secret") {
      await prisma.member.update({ where: { id: seed.id }, data: { secret: flag } });
      report.updated.push(seed.id);
    } else {
      report.skipped.push({ id: seed.id, fields: diff });
    }
  }
  return report;
}

function parseMode(): SeedMode {
  const args = process.argv.slice(2);
  const env = process.env.SEED_MODE?.trim().toLowerCase();
  if (args.includes("--update") || env === "update") return "update";
  if (args.includes("--update-flag") || env === "update-flag") return "update-flag";
  return "create-only";
}

async function main() {
  const flag = process.env.CTF_FLAG?.trim();
  if (!flag) {
    console.error("✖ CTF_FLAG is not set. Add it to .env (see .env.example).");
    process.exit(1);
  }
  if (!isValidFlagFormat(flag)) {
    console.error("✖ CTF_FLAG must look like PREFIX{...}, e.g. CSEC-ASTU{...} (letters, digits and _-!@#$%^&*.:+=? inside the braces).");
    process.exit(1);
  }
  const mode = parseMode();
  const prisma = new PrismaClient();
  try {
    const r = await seedMembers(prisma, flag, mode);
    const total = await prisma.member.count();
    console.log(`Seed mode: ${mode}`);
    console.log(`✔ created: ${r.created.join(", ") || "none"}`);
    console.log(`✔ unchanged: ${r.unchanged.join(", ") || "none"}`);
    if (r.updated.length) console.log(`✔ updated: ${r.updated.join(", ")}`);
    for (const s of r.skipped) {
      // Field names only - never values (the secret must not be logged).
      console.log(`⚠ ${s.id} exists and differs in [${s.fields.join(", ")}]; left unchanged (use --update${s.fields.join() === "secret" ? " or --update-flag" : ""}).`);
    }
    console.log(`Members in database: ${total}`);
  } finally {
    await prisma.$disconnect();
  }
}

// Only run when executed directly (not when imported by tests).
const invokedDirectly = process.argv[1] && /seed\.(ts|js|mjs)$/.test(process.argv[1]);
if (invokedDirectly) {
  main().catch((err) => {
    console.error("✖ Seeding failed:", err instanceof Error ? err.message.split("\n")[0] : err);
    process.exit(1);
  });
}
