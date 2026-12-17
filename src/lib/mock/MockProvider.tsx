"use client";

import { useEffect } from "react";

/**
 * MockProvider — initialises the MSW browser service worker when
 * NEXT_PUBLIC_USE_MOCK=true. Renders unconditionally; the env-flag guard is
 * inside the effect so the component tree is never conditionally gated.
 *
 * MSW must run in the browser only (service worker). This is a client
 * component so the effect executes after hydration.
 *
 * Uses async startMockServiceWorker to avoid blocking the React render.
 */
export function MockProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_USE_MOCK !== "true") return;

    async function startMockServiceWorker() {
      const { worker } = await import("./browser");
      await worker.start();
    }

    startMockServiceWorker().catch(console.error);
  }, []);

  return <>{children}</>;
}
