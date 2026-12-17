import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:13000",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
