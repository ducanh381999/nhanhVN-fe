import { defineConfig, devices } from "@playwright/test";
import { STORAGE_STATE_PATH } from "./tests/e2e/support/paths";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  // One browser state per run, written by global-setup after a single login.
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:13000",
    storageState: STORAGE_STATE_PATH,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
