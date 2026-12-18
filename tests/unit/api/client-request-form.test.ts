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

const problemResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/problem+json" } });

describe("requestForm", () => {
  it("POSTs the FormData with the Bearer header and no Content-Type", async () => {
    const fetchFn = stubFetch(async () => new Response(JSON.stringify({ id: "f1" }), { status: 201 }));
    const client = createApiClient({ baseUrl: "http://api", getAuthHeaders: () => ({ Authorization: "Bearer t" }) });
    const fd = new FormData();
    fd.append("kind", "image");
    const result = await client.requestForm<{ id: string }>("/api/v1/category-files", fd);
    expect(result).toEqual({ id: "f1" });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api/api/v1/category-files");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(fd);
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer t");
    expect(Object.keys(headers).map((k) => k.toLowerCase())).not.toContain("content-type");
  });

  it("returns undefined on 204", async () => {
    stubFetch(async () => new Response(null, { status: 204 }));
    const client = createApiClient({ baseUrl: "" });
    expect(await client.requestForm("/x", new FormData())).toBeUndefined();
  });

  it("calls onUnauthorized and throws ApiError on 401", async () => {
    stubFetch(async () => new Response("", { status: 401 }));
    const onUnauthorized = vi.fn();
    const client = createApiClient({ baseUrl: "", onUnauthorized });
    await expect(client.requestForm("/x", new FormData())).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("maps a 400 problem body with errors to ApiError", async () => {
    stubFetch(async () =>
      problemResponse(400, {
        type: "t",
        title: "One or more validation errors occurred.",
        status: 400,
        traceId: "tr",
        errors: { file: ["Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP."] },
      }),
    );
    const client = createApiClient({ baseUrl: "" });
    const err = await client.requestForm("/x", new FormData()).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(400);
    expect((err as ApiError).problem.errors?.file?.[0]).toBe("Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.");
  });

  it("throws ApiError with the status for a non-JSON 413", async () => {
    stubFetch(async () => new Response("", { status: 413 }));
    const client = createApiClient({ baseUrl: "" });
    await expect(client.requestForm("/x", new FormData())).rejects.toMatchObject({ status: 413 });
  });

  it("throws a status-0 ApiError on network failure", async () => {
    stubFetch(async () => {
      throw new TypeError("fail");
    });
    const client = createApiClient({ baseUrl: "" });
    await expect(client.requestForm("/x", new FormData())).rejects.toMatchObject({ status: 0 });
  });
});
