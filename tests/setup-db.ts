import { inject } from "vitest";
// @ts-expect-error - plain ESM helper without type declarations
import { assertLocalDatabaseUrl } from "./pg-harness.mjs";

// Runs before each test file is imported: point Prisma at the throwaway database.
const url = inject("testDatabaseUrl");
assertLocalDatabaseUrl(url);
process.env.DATABASE_URL = url;
process.env.DIRECT_URL = url;
