import type { TestProject } from "vitest/node";
import { PrismaClient } from "@prisma/client";
import { seedMembers } from "../prisma/seed";
// @ts-expect-error - plain ESM helper without type declarations
import { assertLocalDatabaseUrl, pushSchema, startTestDatabase } from "./pg-harness.mjs";

const TEST_FLAG = "CSEC-ASTU{test_flag_for_vitest_only}";

declare module "vitest" {
  export interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

/** Throwaway local PostgreSQL with a fresh database, seeded; removed after the run. */
export default async function setup(project: TestProject) {
  const db = await startTestDatabase("vitest");
  assertLocalDatabaseUrl(db.url);
  pushSchema(db.url);
  const prisma = new PrismaClient({ datasources: { db: { url: db.url } } });
  await seedMembers(prisma, TEST_FLAG, "update");
  await prisma.$disconnect();
  project.provide("testDatabaseUrl", db.url);
  return async () => {
    await db.stop();
  };
}
