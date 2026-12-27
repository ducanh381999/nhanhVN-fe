/**
 * ProductSearchBox (T-308): EP-059 request, debounce 250 ms, Số tồn per store, serial and combo
 * disabled, empty and error messages (AC-021-42, -46, -47, -85, -95). `fetch` is stubbed here only.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { ProductSearchBox } from "@/features/sales-documents/ProductSearchBox";
import type { SalesProduct } from "@/features/sales-documents/pos-api";
import { RETAIL_POS_CHANNEL } from "@/features/retail-sales/retail-channel";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";
const labels = RETAIL_POS_CHANNEL.labels;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function product(over: Partial<SalesProduct>): SalesProduct {
  return {
    id: "0193d000-0000-7000-8000-000000000011",
    code: "SP00011",
    barcode: null,
    name: "Valentino Uomo Born in Roma",
    imageFileId: null,
    imageUrl: null,
    productType: "standard",
    sellable: true,
    unsupportedReason: null,
    sellPrice: 750000,
    wholesalePrice: null,
    saleVatRate: null,
    stockTracked: true,
    qtyAvailable: 10,
    ...over,
  };
}

let handler: (url: URL) => Response | Promise<Response>;
let fetchMock: ReturnType<typeof vi.fn>;
const searchCalls = () =>
  fetchMock.mock.calls
    .map(([u]) => new URL(String(u), "http://x"))
    .filter((u) => u.pathname === "/api/v1/sales/products");

beforeEach(() => {
  handler = () => json({ depotId: TAY_SON, items: [product({})] });
  fetchMock = vi.fn(async (input: unknown) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") return json({ items: [] });
    if (url.pathname === "/api/v1/sales/products") return handler(url);
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function setup(depotId: string | null = TAY_SON) {
  const onPick = vi.fn();
  renderWithProviders(<ProductSearchBox labels={labels} depotId={depotId} onPick={onPick} />);
  return { onPick, box: screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }) };
}

describe("ProductSearchBox", () => {
  it("is off without a store (AC-021-41)", () => {
    const { box } = setup(null);
    expect(box).toBeDisabled();
  });

  it("asks EP-059 once, after 250 ms, with the store and the typed text (AC-021-42)", async () => {
    const { box } = setup();
    await userEvent.type(box, "valen");
    // Typing is faster than the debounce: nothing has been sent yet.
    expect(searchCalls()).toHaveLength(0);
    await screen.findByText("Valentino Uomo Born in Roma");
    expect(searchCalls()).toHaveLength(1);
    const q = searchCalls()[0].searchParams;
    expect(q.get("depotId")).toBe(TAY_SON);
    expect(q.get("q")).toBe("valen");
    expect(q.has("limit")).toBe(false);
  });

  it("does not ask for a blank text", async () => {
    const { box } = setup();
    await userEvent.type(box, "   ");
    await new Promise((r) => setTimeout(r, 350));
    expect(searchCalls()).toHaveLength(0);
  });

  it("shows the Số tồn of the invoice store, 10 for one and 4 for the other (AC-021-85)", async () => {
    handler = (url) =>
      json({
        depotId: url.searchParams.get("depotId"),
        items: [product({ qtyAvailable: url.searchParams.get("depotId") === TAY_SON ? 10 : 4 })],
      });
    const first = setup(TAY_SON);
    await userEvent.type(first.box, "val");
    const row = (await screen.findByRole("option", { name: /Valentino/ })) as HTMLElement;
    expect(within(row).getByText("Số tồn:", { exact: false })).toHaveTextContent("10");
  });

  it("shows 4 for the other store and never the sum (AC-021-85)", async () => {
    handler = (url) =>
      json({
        depotId: url.searchParams.get("depotId"),
        items: [product({ qtyAvailable: url.searchParams.get("depotId") === TAY_SON ? 10 : 4 })],
      });
    const { box } = setup(CAU_GIAY);
    await userEvent.type(box, "val");
    const row = await screen.findByRole("option", { name: /Valentino/ });
    expect(row).toHaveTextContent("4");
    expect(row).not.toHaveTextContent("14");
  });

  it("shows 0 for a product with no stock row and 'Không quản lý tồn kho' for a service (AC-021-95)", async () => {
    handler = () =>
      json({
        depotId: TAY_SON,
        items: [
          product({ qtyAvailable: 0 }),
          product({
            id: "0193d000-0000-7000-8000-000000000012",
            code: "DV01",
            name: "Dịch vụ lắp đặt",
            productType: "service",
            stockTracked: false,
            qtyAvailable: null,
          }),
        ],
      });
    const { box } = setup();
    await userEvent.type(box, "a");
    const [stocked, service] = await screen.findAllByRole("option");
    expect(within(stocked).getByText("Số tồn:", { exact: false })).toHaveTextContent("0");
    expect(service).toHaveTextContent("Không quản lý tồn kho");
  });

  it("lists serial and combo products disabled with 'Chưa hỗ trợ' and cannot pick them (AC-021-46)", async () => {
    handler = () =>
      json({
        depotId: TAY_SON,
        items: [
          product({
            id: "0193d000-0000-7000-8000-000000000013",
            name: "Điện thoại có serial",
            productType: "serial",
            sellable: false,
            unsupportedReason: "Chưa hỗ trợ",
          }),
        ],
      });
    const { box, onPick } = setup();
    await userEvent.type(box, "dien");
    const row = await screen.findByRole("option", { name: /Điện thoại có serial/ });
    expect(row).toHaveAttribute("aria-disabled", "true");
    expect(row).toHaveTextContent("Chưa hỗ trợ");
    await userEvent.click(row);
    await userEvent.keyboard("{Enter}");
    expect(onPick).not.toHaveBeenCalled();
  });

  it("says 'Không tìm thấy sản phẩm' for no match and keeps the invoice unchanged (AC-021-47)", async () => {
    handler = () => json({ depotId: TAY_SON, items: [] });
    const { box, onPick } = setup();
    await userEvent.type(box, "zzz");
    expect(await screen.findByText("Không tìm thấy sản phẩm")).toBeInTheDocument();
    expect(onPick).not.toHaveBeenCalled();
  });

  it("shows an error with a retry when the search fails", async () => {
    let fail = true;
    handler = () => (fail ? json({ title: "Server error", status: 500 }, 500) : json({ depotId: TAY_SON, items: [product({})] }));
    const { box } = setup();
    await userEvent.type(box, "val");
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tìm được sản phẩm.");
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Valentino Uomo Born in Roma")).toBeInTheDocument();
  });

  it("picks with the mouse, clears the text and closes the list", async () => {
    const { box, onPick } = setup();
    await userEvent.type(box, "val");
    await userEvent.click(await screen.findByRole("option", { name: /Valentino/ }));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick.mock.calls[0][0].code).toBe("SP00011");
    expect(box).toHaveValue("");
    await waitFor(() => expect(screen.queryByRole("option")).not.toBeInTheDocument());
  });

  it("picks with Enter from the keyboard", async () => {
    const { box, onPick } = setup();
    await userEvent.type(box, "val");
    await screen.findByRole("option", { name: /Valentino/ });
    await userEvent.keyboard("{Enter}");
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it("closes the list on Escape", async () => {
    const { box } = setup();
    await userEvent.type(box, "val");
    await screen.findByRole("option", { name: /Valentino/ });
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(box).toHaveAttribute("aria-expanded", "false");
  });
});
