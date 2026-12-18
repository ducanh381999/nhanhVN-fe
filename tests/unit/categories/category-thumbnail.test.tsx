/**
 * CategoryThumbnail: EP-051 via requestBlob (Bearer), object URL cached per file id (categories-api "Frontend notes").
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import { CategoryThumbnail } from "@/features/categories/CategoryThumbnail";
import { formatBlockedLines } from "@/features/categories/blocked-message";

let fetchMock: ReturnType<typeof vi.fn>;
let createUrl: ReturnType<typeof vi.fn>;
const fileCalls = () => fetchMock.mock.calls.filter((c) => String(c[0]).includes("/api/v1/category-files/"));

beforeEach(() => {
  createUrl = vi.fn(() => "blob:test-url");
  Object.defineProperty(globalThis.URL, "createObjectURL", { value: createUrl, configurable: true, writable: true });
  fetchMock = vi.fn(async (url: unknown) => {
    const u = String(url);
    if (u.includes("/api/v1/depots")) return new Response(JSON.stringify({ items: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
    if (u.includes("file-fail")) return new Response(JSON.stringify({ title: "Not found" }), { status: 404, headers: { "Content-Type": "application/json" } });
    // Minimal Response-like object: requestBlob only reads status, ok and blob(); this avoids
    // depending on how the test environment's Response treats a jsdom Blob body.
    return { status: 200, ok: true, blob: async () => new Blob(["x"], { type: "image/png" }) };
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CategoryThumbnail", () => {
  it("fetches once per file id with the Bearer header, reuses the object URL and sets alt text", async () => {
    const { rerender } = renderWithProviders(
      <>
        <CategoryThumbnail fileId="file-a" alt="Ảnh Nước hoa" />
        <CategoryThumbnail fileId="file-a" alt="Icon Nước hoa" />
      </>,
    );
    const imgs = await screen.findAllByRole("img");
    expect(imgs).toHaveLength(2);
    expect(imgs[0]).toHaveAttribute("src", "blob:test-url");
    expect(screen.getByAltText("Ảnh Nước hoa")).toBeInTheDocument();
    expect(screen.getByAltText("Icon Nước hoa")).toBeInTheDocument();

    rerender(<CategoryThumbnail fileId="file-a" alt="Ảnh Nước hoa" />);
    await screen.findByAltText("Ảnh Nước hoa");
    expect(fileCalls()).toHaveLength(1);
    expect(createUrl).toHaveBeenCalledTimes(1);
    const headers = (fileCalls()[0][1] as RequestInit).headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-token");
  });

  it("renders nothing when there is no file id", () => {
    renderWithProviders(<CategoryThumbnail fileId={null} alt="Ảnh x" />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(fileCalls()).toHaveLength(0);
  });

  it("renders an empty cell, not a broken image, when the fetch fails", async () => {
    renderWithProviders(<CategoryThumbnail fileId="file-fail" alt="Ảnh y" />);
    await waitFor(() => expect(fileCalls()).toHaveLength(1));
    expect(screen.queryByRole("img")).toBeNull();
  });
});

describe("formatBlockedLines", () => {
  it("lists products and/or children then the hint", () => {
    const lines = formatBlockedLines([
      { id: "1", name: "A", code: null, productCount: 1200, childCount: 0 },
      { id: "2", name: "B", code: "B", productCount: 0, childCount: 2 },
    ]);
    expect(lines).toEqual([
      "A: đang có 1.200 sản phẩm",
      "B: đang có 2 danh mục con",
      'Hãy dùng "Ngừng hoạt động" thay vì xóa.',
    ]);
  });
});
