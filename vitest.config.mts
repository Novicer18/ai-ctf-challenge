import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(here, "src"),
      // "server-only" throws outside the React Server Components bundler; stub it in tests.
      "server-only": path.resolve(here, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    // Starts a throwaway local PostgreSQL + fresh database (never Neon / never .env's DATABASE_URL).
    globalSetup: ["tests/global-setup.ts"],
    // Points every test file at that database and refuses non-local URLs.
    setupFiles: ["tests/setup-db.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: "test",
      // Placeholder until setup-db.ts injects the real local URL; keeps .env from ever being used.
      DATABASE_URL: "postgresql://invalid@127.0.0.1:1/unset",
      DIRECT_URL: "postgresql://invalid@127.0.0.1:1/unset",
      CTF_FLAG: "CSEC-ASTU{test_flag_for_vitest_only}",
      ORGANIZER_PASSWORD: "organizer-test-password-123",
      SESSION_SECRET: "test-session-secret-0123456789abcdef0123456789abcdef",
      AI_PROVIDER: "mock",
      ANTHROPIC_API_KEY: "",
      GEMINI_API_KEY: "",
    },
  },
});
