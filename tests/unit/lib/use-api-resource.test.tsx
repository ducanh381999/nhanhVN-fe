import React from "react";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import { renderHook, waitFor, act, cleanup } from "@testing-library/react";
import { AuthContext, type AuthContextValue } from "@/features/auth/AuthProvider";
import { DepotFilterProvider } from "@/features/depot-filter/DepotFilterProvider";
import { server } from "../test-utils/msw";
import { useApiResource } from "@/lib/api/use-api-resource";
import { ApiError } from "@/lib/api/client";

afterEach(cleanup);

const MOCK_AUTH: AuthContextValue = {
  status: "authenticated",
  token: "test-token",
  login: async () => ({ accessToken: "test-token", tokenType: "Bearer", expiresAt: "2099-12-31T00:00:00Z" }),
  logout: async () => {},
};

function AllProviders({ children }: { children: React.ReactNode }) {
  return (
    <AuthContext.Provider value={MOCK_AUTH}>
      <DepotFilterProvider>{children}</DepotFilterProvider>
    </AuthContext.Provider>
  );
}

beforeAll(() => server.listen());
afterAll(() => server.close());

const DUMMY_PROBLEM = { type: "", title: "err", status: 0, traceId: "" } as const;

describe("useApiResource", () => {
  it("starts in loading state", () => {
    const fetcher = vi.fn(() => new Promise(() => {})); // never resolves
    const { result } = renderHook(() => useApiResource(fetcher, "k1"), { wrapper: AllProviders });
    expect(result.current.status).toBe("loading");
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it("transitions to success state with data", async () => {
    const fetcher = vi.fn().mockResolvedValue({ name: "test" });
    const { result } = renderHook(() => useApiResource(fetcher, "k2"), { wrapper: AllProviders });
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.data).toEqual({ name: "test" });
    expect(result.current.error).toBeNull();
  });

  it("transitions to error state on ApiError", async () => {
    const apiError = new ApiError("Not Found", 404, { ...DUMMY_PROBLEM, status: 404, title: "Not Found" });
    const fetcher = vi.fn().mockRejectedValue(apiError);
    const { result } = renderHook(() => useApiResource(fetcher, "k3"), { wrapper: AllProviders });
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toBe(apiError);
    expect(result.current.data).toBeNull();
  });

  it("wraps non-ApiError in ApiError with status 0", async () => {
    const networkError = new Error("Network error");
    const fetcher = vi.fn().mockRejectedValue(networkError);
    const { result } = renderHook(() => useApiResource(fetcher, "k4"), { wrapper: AllProviders });
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect(result.current.error?.status).toBe(0);
  });

  it("re-fetches when retry is called", async () => {
    const fetcher = vi.fn().mockResolvedValue({ name: "test" });
    const { result } = renderHook(() => useApiResource(fetcher, "k5"), { wrapper: AllProviders });
    await waitFor(() => expect(result.current.status).toBe("success"));
    const callCount = fetcher.mock.calls.length;
    act(() => result.current.retry());
    await waitFor(() => expect(fetcher.mock.calls.length).toBeGreaterThan(callCount));
  });

  it("sets loading state before each re-fetch", async () => {
    const fetcher = vi.fn().mockResolvedValue({ name: "test" });
    const { result } = renderHook(() => useApiResource(fetcher, "k6"), { wrapper: AllProviders });
    await waitFor(() => expect(result.current.status).toBe("success"));
    act(() => result.current.retry());
    expect(result.current.status).toBe("loading");
  });
});
