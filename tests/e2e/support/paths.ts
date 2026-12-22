import os from "node:os";
import path from "node:path";

/**
 * Where global-setup saves the logged-in browser state. It holds an access token, so the
 * default is outside the repository; E2E_STORAGE_STATE overrides it.
 */
export const STORAGE_STATE_PATH =
  process.env.E2E_STORAGE_STATE ?? path.join(os.tmpdir(), "nhanhvn-e2e", "storage-state.json");
