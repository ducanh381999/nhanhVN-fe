import fs from "node:fs";
import path from "node:path";
import { chromium, type FullConfig } from "@playwright/test";
import { login } from "./support/login";
import { STORAGE_STATE_PATH } from "./support/paths";

/**
 * Logs in once and saves the browser state for every spec. When the stack or the
 * credentials are missing it throws "Blocked: ...", so a run without the stack is reported
 * as blocked and never as passed.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]?.use.baseURL;
  const username = process.env.E2E_USERNAME;
  const password = process.env.E2E_PASSWORD;

  if (!baseURL) {
    throw new Error("Blocked: stack or credentials missing. No baseURL (set E2E_BASE_URL).");
  }
  if (!username || !password) {
    throw new Error(
      "Blocked: stack or credentials missing. Set E2E_USERNAME and E2E_PASSWORD in the environment.",
    );
  }

  try {
    await fetch(new URL("/login", baseURL), { signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Error(`Blocked: stack or credentials missing. Stack not reachable at ${baseURL}`);
  }

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    await login(page, username, password);
    fs.mkdirSync(path.dirname(STORAGE_STATE_PATH), { recursive: true });
    await context.storageState({ path: STORAGE_STATE_PATH });
  } finally {
    await browser.close();
  }
}
