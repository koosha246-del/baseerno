import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    // jsdom for React component tests; unit tests that don't touch
    // the DOM still run fine in this environment.
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./vitest.setup.ts"],
    // Integration tests need a real Postgres. They self-skip when
    // DATABASE_URL is absent (local dev), and run in CI where the
    // postgres service is provisioned (see .github/workflows/ci.yml).
    testTimeout: 30_000,
    // Windows stability: under the default `threads` pool the jsdom-heavy
    // suite intermittently died with "Timeout waiting for worker to
    // respond" (10 errors in a full local run). `forks` gives each test
    // file its own process — slower to start but far more reliable, and
    // the longer teardown window absorbs slow jsdom cleanup on HDDs.
    pool: "forks",
    teardownTimeout: 30_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      reportsDirectory: "./coverage",
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 70,
        statements: 80,
      },
    },
  },
});
