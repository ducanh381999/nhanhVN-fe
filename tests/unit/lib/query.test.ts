import { describe, it, expect } from "vitest";
import { buildQuery } from "@/lib/api/query";

describe("buildQuery", () => {
  it("returns empty string for empty params", () => {
    expect(buildQuery({})).toBe("");
  });

  it("builds simple query string", () => {
    expect(buildQuery({ page: 1, pageSize: 10 })).toBe("?page=1&pageSize=10");
  });

  it("omits null values", () => {
    expect(buildQuery({ a: "x", b: null })).toBe("?a=x");
  });

  it("omits undefined values", () => {
    expect(buildQuery({ a: "x", b: undefined })).toBe("?a=x");
  });

  it("omits empty string values", () => {
    expect(buildQuery({ a: "x", b: "" })).toBe("?a=x");
  });

  it("includes false boolean", () => {
    expect(buildQuery({ active: false })).toBe("?active=false");
  });

  it("includes zero number", () => {
    expect(buildQuery({ page: 0 })).toBe("?page=0");
  });

  it("encodes special characters", () => {
    const qs = buildQuery({ q: "áo thun" });
    expect(qs).toContain("q=");
    // URLSearchParams encodes spaces as '+'; decode the full query string
    const params = new URLSearchParams(qs.slice(1));
    expect(params.get("q")).toBe("áo thun");
  });
});
