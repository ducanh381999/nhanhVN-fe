/**
 * PosScreen shell (T-308): store gate, the first tab, adding and merging lines, per-store Số tồn,
 * the re-mark when the store changes (AC-021-40, -41, -43, -44, -85, -86, -95). `fetch` is stubbed
 * here only (ADR-030 D-7).
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { PosScreen } from "@/features/sales-documents/PosScreen";
import { RETAIL_POS_CHANNEL } from "@/features/retail-sales/retail-channel";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import type { SalesProduct } from "@/features/sales-documents/pos-api";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";
const WATCH = "0193d000-0000-7000-8000-000000000011";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Số tồn of the watch per store: 10 and 4 (AC-021-85). */
const STOCK: Record<string, number> = { [TAY_SON]: 10, [CAU_GIAY]: 4 };

const watch = (depotId: string): SalesProduct => ({
  id: WATCH,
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
  qtyAvailable: STOCK[depotId] ?? 0,
});

let stockHandler: (url: URL) => Response;
let fetchMock: ReturnType<typeof vi.fn>;
const callsTo = (path: string) =>
  fetchMock.mock.calls.map(([u]) => new URL(String(u), "http://x")).filter((u) => u.pathname === path);

beforeEach(() => {
  stockHandler = (url) => {
    const depotId = url.searchParams.get("depotId")!;
    return json({
      depotId,
      items: url.searchParams
        .getAll("productId")
        .map((productId) => ({ productId, stockTracked: true, qtyAvailable: STOCK[depotId] ?? 0 })),
    });
  };
  fetchMock = vi.fn(async (input: unknown) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") {
      return json({
        items: [
          { id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" },
          { id: CAU_GIAY, code: "CG", name: "Cầu Giấy", type: "store" },
        ],
      });
    }
    if (url.pathname === "/api/v1/sales/products") {
      const depotId = url.searchParams.get("depotId")!;
      return json({ depotId, items: [watch(depotId)] });
    }
    if (url.pathname === "/api/v1/sales/stock-availability") return stockHandler(url);
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function HeaderStore() {
  const { depotId, setDepotId } = useDepotFilter();
  return (
    <button type="button" onClick={() => setDepotId(null)}>
      {`header:${depotId ?? "all"}`}
    </button>
  );
}

function setup() {
  renderWithProviders(
    <>
      <HeaderStore />
      <PosScreen config={RETAIL_POS_CHANNEL} />
    </>,
  );
}

async function chooseStore(name: string) {
  await screen.findByRole("option", { name });
  await userEvent.selectOptions(screen.getByLabelText("Cửa hàng bán"), name);
}

async function addWatch() {
  await userEvent.type(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }), "val");
  await userEvent.click(await screen.findByRole("option", { name: /Valentino/ }));
}

const stockCell = () => within(screen.getByText("SP00011").closest("tr")!).getAllByRole("cell")[5];
const quantityCell = () => within(screen.getByText("SP00011").closest("tr")!).getAllByRole("cell")[4];

describe("opening SCR-031 (AC-021-40)", () => {
  it("shows one invoice tab, an empty grid, the disabled bottom tabs and the customer tab", async () => {
    setup();
    expect(screen.getByRole("heading", { name: "Bán lẻ" })).toBeInTheDocument();
    const tabs = screen.getAllByRole("tab", { name: "Hóa đơn 1" });
    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Chưa có sản phẩm")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Khách hàng" })).toHaveAttribute("aria-selected", "true");
    for (const name of ["Xuất hóa đơn", "Quà tặng", "Ca làm việc"]) {
      expect(screen.getByRole("tab", { name })).toBeDisabled();
    }
    expect(screen.getByText("Chưa chọn khách hàng")).toBeInTheDocument();
    await screen.findByRole("option", { name: "Tây Sơn" });
  });
});

describe("store gate (AC-021-41)", () => {
  it("asks for a store and blocks the search until one is chosen", async () => {
    setup();
    expect(screen.getByText("Chọn cửa hàng bán")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" })).toBeDisabled();
    await chooseStore("Tây Sơn");
    expect(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" })).toBeEnabled();
    expect(screen.queryByText("Chọn cửa hàng bán")).not.toBeInTheDocument();
  });

  it("writes the choice to the shared store selection", async () => {
    setup();
    await chooseStore("Cầu Giấy");
    expect(screen.getByRole("button", { name: `header:${CAU_GIAY}` })).toBeInTheDocument();
  });

  it("blocks the search again when the header goes back to all stores", async () => {
    setup();
    await chooseStore("Tây Sơn");
    await userEvent.click(screen.getByRole("button", { name: `header:${TAY_SON}` }));
    expect(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" })).toBeDisabled();
  });
});

describe("adding products (AC-021-43, -44)", () => {
  it("adds a line with quantity 1 and the product price", async () => {
    setup();
    await chooseStore("Tây Sơn");
    await addWatch();
    const row = screen.getByText("SP00011").closest("tr")!;
    const cells = within(row).getAllByRole("cell");
    expect(cells[2]).toHaveTextContent("750.000");
    expect(cells[4]).toHaveTextContent("1");
    expect(cells[6]).toHaveTextContent("750.000");
    expect(cells[7]).toHaveTextContent("750.000");
  });

  it("raises the quantity of the existing line when the product is picked again", async () => {
    setup();
    await chooseStore("Tây Sơn");
    await addWatch();
    await addWatch();
    expect(screen.getAllByText("SP00011")).toHaveLength(1);
    expect(quantityCell()).toHaveTextContent("2");
  });

  it("deletes a ticked line", async () => {
    setup();
    await chooseStore("Tây Sơn");
    await addWatch();
    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn dòng SP00011" }));
    await userEvent.click(screen.getByRole("button", { name: "Xóa dòng đã chọn" }));
    expect(screen.queryByText("SP00011")).not.toBeInTheDocument();
    expect(screen.getByText("Chưa có sản phẩm")).toBeInTheDocument();
  });

  it("focuses the search on F3", async () => {
    setup();
    await chooseStore("Tây Sơn");
    fireEvent.keyDown(window, { key: "F3" });
    expect(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" })).toHaveFocus();
  });
});

describe("Số tồn per store (AC-021-85, -95)", () => {
  it("shows 10 for Tây Sơn", async () => {
    setup();
    await chooseStore("Tây Sơn");
    await addWatch();
    expect(stockCell()).toHaveTextContent("10");
    expect(stockCell()).not.toHaveTextContent("14");
  });

  it("shows 4 for Cầu Giấy", async () => {
    setup();
    await chooseStore("Cầu Giấy");
    await addWatch();
    expect(stockCell()).toHaveTextContent("4");
  });

  it("shows 0 and marks the line for a product with no stock row (AC-021-95)", async () => {
    delete STOCK[CAU_GIAY];
    try {
      setup();
      await chooseStore("Cầu Giấy");
      await addWatch();
      expect(stockCell()).toHaveTextContent("0");
      expect(within(stockCell()).getByText("Vượt tồn kho")).toBeInTheDocument();
    } finally {
      STOCK[CAU_GIAY] = 4;
    }
  });
});

describe("changing the store (AC-021-86)", () => {
  it("asks EP-060 for the lines and re-marks the ones above the new stock", async () => {
    setup();
    await chooseStore("Tây Sơn");
    await addWatch();
    for (let i = 0; i < 4; i++) await addWatch(); // quantity 5: fine for 10, above 4
    expect(quantityCell()).toHaveTextContent("5");
    expect(screen.queryByText("Vượt tồn kho")).not.toBeInTheDocument();

    await chooseStore("Cầu Giấy");
    await waitFor(() => expect(stockCell()).toHaveTextContent("4"));
    expect(within(stockCell()).getByText("Vượt tồn kho")).toBeInTheDocument();

    const q = callsTo("/api/v1/sales/stock-availability").at(-1)!.searchParams;
    expect(q.get("depotId")).toBe(CAU_GIAY);
    expect(q.getAll("productId")).toEqual([WATCH]);
  });

  it("clears the mark when the new store covers the quantity", async () => {
    setup();
    await chooseStore("Cầu Giấy");
    await addWatch();
    for (let i = 0; i < 4; i++) await addWatch();
    expect(within(stockCell()).getByText("Vượt tồn kho")).toBeInTheDocument();

    await chooseStore("Tây Sơn");
    await waitFor(() => expect(stockCell()).toHaveTextContent("10"));
    expect(screen.queryByText("Vượt tồn kho")).not.toBeInTheDocument();
  });

  it("shows an error with a retry when the stock call fails, then recovers", async () => {
    setup();
    await chooseStore("Tây Sơn");
    await addWatch();
    const ok = stockHandler;
    stockHandler = () => json({ title: "Server error", status: 500 }, 500);
    await chooseStore("Cầu Giấy");
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được số tồn.");

    stockHandler = ok;
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(stockCell()).toHaveTextContent("4"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not ask EP-060 when the invoice has no lines", async () => {
    setup();
    await chooseStore("Tây Sơn");
    await chooseStore("Cầu Giấy");
    expect(callsTo("/api/v1/sales/stock-availability")).toHaveLength(0);
  });
});
