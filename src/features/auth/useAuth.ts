"use client";

/**
 * Hook to consume the AuthContext.
 * Must be called inside an AuthProvider.
 */
import { useContext } from "react";
import { AuthContext, type AuthContextValue } from "./AuthProvider";

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be called inside an AuthProvider");
  }
  return ctx;
}
