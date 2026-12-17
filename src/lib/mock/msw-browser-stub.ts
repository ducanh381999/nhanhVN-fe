/**
 * Server-side stub for msw/browser.
 * Turbopack resolves this file when building the server bundle so the Service
 * Worker code (which requires browser globals) is never evaluated on the
 * server.  MockProvider only imports the real msw/browser at runtime in the
 * browser via a dynamic import(); this stub is never executed.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
export const setupWorker = (..._args: any[]): any => ({
  start: () => Promise.resolve(undefined),
  stop: () => Promise.resolve(),
});
