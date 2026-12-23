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
    // BUG-016 / F-174: mitigation only, NOT proven to be the fix. The failure
    // ("Vitest failed to find the current suite") is intermittent and was seen with 4 and 11
    // workers alike, so it is not a worker-count effect. 4 workers is kept because every
    // recorded clean run used it. See the T-278 report and docs/unslop-audit.md E-3.
    maxWorkers: 4,
  },
});
