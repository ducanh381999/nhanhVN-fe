import { vi, beforeAll, afterEach, afterAll } from "vitest";
import { cleanup } from "@testing-library/react";
import { setupServer } from "msw/node";
import { handlers } from "@/lib/mock/handlers";

/** Shared MSW server instance for unit tests. */
export const server = setupServer(...handlers);

/**
 * Registers MSW lifecycle hooks (listen / resetHandlers / close) plus
 * NEXT_PUBLIC_API_URL stub for the calling test file.
 *
 * Call once at the top level of any test file that uses MSW handlers.
 * tests/unit/lib/use-api-resource.test.tsx manages its own lifecycle, so it
 * must NOT call this function (it would double-listen on the same server
 * instance and trigger an MSW Invariant Violation).
 */
export function setupMswLifecycle(): void {
  beforeAll(() => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    server.listen({ onUnhandledFrame: "error" });
  });

  afterEach(() => {
    server.resetHandlers();
    cleanup();
  });

  afterAll(() => {
    server.close();
    vi.unstubAllEnvs();
  });
}
