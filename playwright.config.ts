import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: true,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: "list",
  use: {
    // E2E_BASE_URL lets CI (or a local second instance) point at a port
    // other than dev's default 3000 without editing this file.
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // `next start` CANNOT serve this app: next.config sets output:"standalone"
    // (the `next start` command 500s with missing webpack chunks — verified
    // empirically), so CI runs the dev server too; it boots fast and does not
    // need a full build. E2E_COMMAND overrides for exotic setups.
    command: process.env.E2E_COMMAND ?? "npm run dev",
    url: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 180000,
  },
});
