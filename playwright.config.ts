import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run against a running app (default http://localhost:3000)
// with PAYMENT_PROVIDER=test and the development seed loaded.
// CHROMIUM_PATH lets a locally installed Chromium be reused instead of downloading one.
export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 90_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined,
  },
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"] } }],
});
