/**
 * Persists and reads the auth token from localStorage.
 * Key: nhanhvn.auth (ADR-015 decision b).
 * Never logs token values (security.md, ADR-015 k).
 */

export const STORAGE_KEY = "nhanhvn.auth";

export interface StoredAuth {
  accessToken: string;
  expiresAt: string; // ISO 8601 UTC date-time string
}

/**
 * Read the stored auth. Returns null if:
 * - localStorage is unavailable (SSR)
 * - no value stored
 * - JSON is corrupt (clears the entry)
 * - expiresAt has passed (clears the entry)
 */
export function readStoredAuth(): StoredAuth | null {
  if (typeof window === "undefined") return null;

  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }

  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Corrupt JSON → clear and treat as no token
    clearStoredAuth();
    return null;
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    typeof (parsed as Record<string, unknown>).accessToken !== "string" ||
    typeof (parsed as Record<string, unknown>).expiresAt !== "string"
  ) {
    clearStoredAuth();
    return null;
  }

  const auth = parsed as StoredAuth;

  // Check expiry (Q-016-2: use expiresAt from response, never decode the JWT)
  if (new Date(auth.expiresAt).getTime() <= Date.now()) {
    clearStoredAuth();
    return null;
  }

  return auth;
}

/**
 * Persist the auth token. Overwrites any existing value.
 */
export function writeStoredAuth(auth: StoredAuth): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
  } catch {
    // Storage full or blocked — treat as transient failure, don't throw
  }
}

/**
 * Remove the stored auth. Safe to call when nothing is stored.
 */
export function clearStoredAuth(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Best-effort
  }
}
