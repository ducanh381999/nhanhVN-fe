import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",

  /**
   * T-096: msw/browser is a browser-only module (Service Worker API).
   * Turbopack alias: tell it to resolve msw/browser only in browser contexts.
   * When running in a server/SSR context the module is left undefined so the
   * dynamic import in MockProvider.tsx is unreachable at runtime anyway.
   */
  turbopack: {
    resolveAlias: {
      "msw/browser": { browser: "msw/browser", default: "./src/lib/mock/msw-browser-stub.ts" },
    },
  },
};

export default nextConfig;
