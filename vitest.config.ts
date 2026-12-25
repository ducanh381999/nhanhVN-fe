import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    // BUG-016: maxWorkers is NOT the fix. The known trigger is a cwd with a lowercase drive letter
    // (`d:\...`): "Vitest failed to find the current suite" in every file, with or without this
    // setting; from an uppercase cwd (`D:\...`) the suite passes (qa/evidence/T-263-case-probe-host.txt;
    // Orchestrator probe of 2026-12-25). Run the unit tests from a cwd with an uppercase drive letter.
    // Resolving the directory with fs.realpathSync.native did not help (tried in T-289 R-6). The
    // internal mechanism is not verified. 4 workers is kept only because every recorded clean run used it.
    maxWorkers: 4,
  },
});
