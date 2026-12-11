import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a real Next.js server in MOCK AI mode. The web
 * server launcher (tests/e2e/serve.mjs) starts a throwaway local PostgreSQL with
 * a fresh seeded database, so e2e runs never touch your real (Neon) database
 * and never depend on live model behaviour.
 * Set E2E_USE_BUILD=1 to test the production build instead of the dev server.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `node tests/e2e/serve.mjs ${PORT} ${process.env.E2E_USE_BUILD ? "start" : "dev"}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    env: {
      CTF_FLAG: "CSEC-ASTU{e2e_test_flag}",
      ORGANIZER_PASSWORD: "e2e-organizer-password",
      SESSION_SECRET: "e2e-session-secret-0123456789abcdef0123456789abcdef",
      AI_PROVIDER: "mock",
      ANTHROPIC_API_KEY: "",
      GEMINI_API_KEY: "",
      COOKIE_SECURE: "false",
    },
  },
});
