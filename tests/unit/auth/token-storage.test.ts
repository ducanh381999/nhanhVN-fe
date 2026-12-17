/**
 * Tests for token-storage.ts
 * Pure unit tests — no React, no mocks needed; jsdom provides localStorage.
 * Coverage: read (valid), read (expired → null + clear), read (corrupt → null + clear),
 *           write, clear.
 */

import { beforeEach, describe, expect, it } from "vitest";
import {
  STORAGE_KEY,
  clearStoredAuth,
  readStoredAuth,
  writeStoredAuth,
} from "@/features/auth/token-storage";

function future(offsetMs = 3_600_000): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

function past(offsetMs = 1_000): string {
  return new Date(Date.now() - offsetMs).toISOString();
}

describe("token-storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // ---- readStoredAuth ----

  it("returns stored auth when token is valid and not expired", () => {
    const auth = { accessToken: "valid-token-123", expiresAt: future() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));

    const result = readStoredAuth();

    expect(result).toEqual(auth);
  });

  it("returns null and clears storage when token is expired", () => {
    const auth = { accessToken: "old-token", expiresAt: past() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));

    const result = readStoredAuth();

    expect(result).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("returns null and clears storage when JSON is corrupt", () => {
    localStorage.setItem(STORAGE_KEY, "not-valid-json{{{");

    const result = readStoredAuth();

    expect(result).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("returns null when no value is stored", () => {
    expect(readStoredAuth()).toBeNull();
  });

  it("returns null and clears storage when stored object has wrong shape", () => {
    // accessToken missing
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ expiresAt: future() }));

    const result = readStoredAuth();

    expect(result).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  // ---- writeStoredAuth ----

  it("writes the auth object to localStorage", () => {
    const expiresAt = future();
    writeStoredAuth({ accessToken: "tok-abc", expiresAt });

    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!)).toEqual({ accessToken: "tok-abc", expiresAt });
  });

  it("overwrites an existing stored value", () => {
    const first = future(3_600_000);
    const second = future(7_200_000);

    writeStoredAuth({ accessToken: "first", expiresAt: first });
    writeStoredAuth({ accessToken: "second", expiresAt: second });

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(stored.accessToken).toBe("second");
  });

  // ---- clearStoredAuth ----

  it("removes the stored token from localStorage", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ accessToken: "to-clear", expiresAt: future() }),
    );

    clearStoredAuth();

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("is a no-op when no token is stored", () => {
    // Should not throw
    expect(() => clearStoredAuth()).not.toThrow();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
