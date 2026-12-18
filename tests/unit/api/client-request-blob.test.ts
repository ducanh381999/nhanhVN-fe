import { describe, it, expect, vi, afterEach } from "vitest";
import { createApiClient, ApiError } from "@/lib/api/client";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(impl: () => Promise<Response>) {
  const fn = vi.fn(impl);
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("requestBlob", () => {
  it("returns the blob on 200 and sends the auth header", async () => {
    const fetchFn = stubFetch(async () => new Response("a,b", { status: 200 }));
    const client = createApiClient({
      baseUrl: "http://api",
      getAuthHeaders: () => ({ Authorization: "Bearer t" }),
    });
    const result = await client.requestBlob("/api/v1/x");
    expect(result).not.toBeNull();
    expect(await result!.blob.text()).toBe("a,b");
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api/api/v1/x");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer t");
  });

  it("returns null on 204", async () => {
    stubFetch(async () => new Response(null, { status: 204 }));
    const client = createApiClient({ baseUrl: "" });
    expect(await client.requestBlob("/x")).toBeNull();
  });

  it("calls onUnauthorized and throws ApiError on 401", async () => {
    stubFetch(async () => new Response("", { status: 401 }));
    const onUnauthorized = vi.fn();
    const client = createApiClient({ baseUrl: "", onUnauthorized });
    await expect(client.requestBlob("/x")).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("throws ApiError carrying the problem detail on 422", async () => {
    stubFetch(
      async () =>
        new Response(
          JSON.stringify({
            type: "t",
            title: "Export limit exceeded",
            status: 422,
            traceId: "tr",
            detail: "Vượt quá giới hạn",
          }),
          { status: 422, headers: { "Content-Type": "application/problem+json" } },
        ),
    );
    const client = createApiClient({ baseUrl: "" });
    const err = await client.requestBlob("/x").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(422);
    expect((err as ApiError).problem.detail).toBe("Vượt quá giới hạn");
  });

  it("throws a status-0 ApiError on network failure", async () => {
    stubFetch(async () => {
      throw new TypeError("fail");
    });
    const client = createApiClient({ baseUrl: "" });
    await expect(client.requestBlob("/x")).rejects.toMatchObject({ status: 0 });
  });
});
