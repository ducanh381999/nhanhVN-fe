/**
 * SCR-027 detail (modal and full page) and the edit page (REQ-020).
 * `fetch` is stubbed here only, with responses shaped as products-api v3 / products-write-api v1.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";

const ID = "0194c000-0000-7000-8000-000000000001";
const push = vi.fn();
let routeId = ID;
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({ id: routeId }),
}));

import { ProductDetailScreen } from "@/features/product-detail/ProductDetailScreen";
import { ProductEditScreen } from "@/features/product-detail/ProductEditScreen";
import { ProductListScreen } from "@/features/products/ProductListScreen";

const stock = (n: number) => ({
  qtyOnHand: n,
  qtyDefective: 1,
  qtyInTransit: 2,
  qtyReserved: 3,
  qtyAvailable: n - 3,
  qtySoldUnconfirmed: 0,
  qtyConfirmed: 0,
});

const DETAIL = {
  id: ID,
  code: "S4G05F03EDP50WC",
  barcode: "3616307101332",
  name: "Gucci Flora",
  imageUrl: null,
  imageFileId: null,
  unit: "Bộ",
  costPrice: 1930000,
  sellPrice: 3500000,
  isActive: true,
  productType: "standard",
  categoryId: "c1",
  categoryName: "Set Nước Hoa",
  brandId: null,
  brandName: null,
  supplierId: "s1",
  supplierName: "Thùy Ngân",
  parentId: "0194c000-0000-7000-8000-000000000009",
  parentCode: "G05F03EDP",
  parentName: "Flora",
  weight: 0.25,
  weightGrams: 250,
  apiId: null,
  tags: ["Sale", "New"],
  attributes: {},
  totals: stock(10),
  stockByDepot: [{ depotId: "d1", depotName: "Tây Sơn", updatedAt: "2026-12-18T10:05:00Z", ...stock(10) }],
  variants: [],
  createdAt: "2026-12-18T10:05:00Z",
  updatedAt: "2026-12-18T10:05:00Z",
  status: "new",
  purchasePrice: 2200000,
  wholesalePrice: 2480000,
  sellMarginPercent: 37.14,
  wholesaleMarginPercent: 11.29,
  purchasePriceIncludesVat: false,
  salePriceIncludesVat: false,
  purchaseVatRate: null,
  saleVatRate: null,
  lengthCm: null,
  widthCm: null,
  heightCm: null,
  createdByName: null,
};

const LIST_ITEM = {
  ...DETAIL,
  qtyOnHand: 10,
  qtyDefective: 0,
  qtyInTransit: 0,
  qtyReserved: 0,
  qtyAvailable: 10,
  qtySoldUnconfirmed: 0,
  qtyConfirmed: 0,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const problem = (status: number) => json({ type: "", title: "Error", status, traceId: "t" }, status);

let routes: Record<string, () => Response> = {};
let fetchMock: ReturnType<typeof vi.fn>;
const calls = (path: string) =>
  fetchMock.mock.calls.filter((c) => String(c[0]).split("?")[0].endsWith(path));

beforeEach(() => {
  push.mockClear();
  routeId = ID;
  routes = {
    "GET /api/v1/depots": () =>
      json({
        items: [
          { id: "d1", code: "TS", name: "Tây Sơn", type: "store" },
          { id: "d2", code: "CG", name: "Cầu Giấy", type: "store" },
        ],
      }),
    "GET /api/v1/categories": () => json({ items: [] }),
    "GET /api/v1/brands": () => json({ items: [] }),
    "GET /api/v1/suppliers": () => json({ items: [] }),
    "GET /api/v1/products": () => json({ items: [LIST_ITEM], page: 1, pageSize: 20, totalCount: 40, depotId: null }),
    [`GET /api/v1/products/${ID}`]: () => json(DETAIL),
  };
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(url).split("?")[0].replace(/^.*(\/api\/)/, "$1")}`;
    return routes[key] ? routes[key]() : problem(404);
  });
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => "blob:image");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

/** The value shown beside a "Label:" term. */
const valueOf = (label: string) => screen.getByText(`${label}:`, { selector: "dt" }).nextElementSibling;
const loaded = () => screen.findByRole("tab", { name: "Thông tin" });

async function openModal() {
  renderWithProviders(<ProductListScreen />);
  await userEvent.click(await screen.findByRole("link", { name: "Gucci Flora" }));
  const dialog = screen.getByRole("dialog");
  await within(dialog).findByRole("tab", { name: "Thông tin" });
  return dialog;
}

describe("Detail modal over the list", () => {
  it("opens from the name link and keeps the page on close, returning focus (AC-020-3, -89)", async () => {
    renderWithProviders(<ProductListScreen />);
    await screen.findByRole("link", { name: "Gucci Flora" });
    await userEvent.click(screen.getByRole("button", { name: /trang sau/i }));
    const link = await screen.findByRole("link", { name: "Gucci Flora" });
    const listCalls = calls("/api/v1/products").length;

    await userEvent.click(link);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(link).toHaveFocus();
    expect(calls("/api/v1/products")).toHaveLength(listCalls);
  });

  it("has a new-page link, fullscreen toggle and close button (AC-020-49, -50)", async () => {
    const dialog = await openModal();
    const newPage = within(dialog).getByRole("link", { name: /Gucci Flora/ });
    expect(newPage).toHaveAttribute("href", `/products/${ID}`);
    expect(newPage).toHaveAttribute("target", "_blank");
    await userEvent.click(within(dialog).getByRole("button", { name: "Phóng to" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Thu nhỏ" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Đóng" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps Tab inside and lets Esc close only the action menu first (AC-020-62, -89)", async () => {
    const dialog = await openModal();
    for (let i = 0; i < 10; i++) {
      await userEvent.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    await userEvent.click(within(dialog).getByRole("button", { name: /Thao tác/ }));
    const items = within(dialog).getAllByRole("menuitem");
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveAttribute("href", `/products/${ID}/edit`);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("keeps the Tab trap and Esc after a click on the backdrop (AC-020-89)", async () => {
    const dialog = await openModal();
    // The shared modal surface renders the backdrop as a sibling overlay; `dialog.parentElement`
    // is now the body (pointer events off), so the click goes to the overlay itself.
    const backdrop = document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')!;
    await userEvent.click(backdrop);
    await userEvent.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await userEvent.click(backdrop);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows an error with retry and leaves the list usable (AC-020-64)", async () => {
    routes[`GET /api/v1/products/${ID}`] = () => problem(500);
    renderWithProviders(<ProductListScreen />);
    await userEvent.click(await screen.findByRole("link", { name: "Gucci Flora" }));
    expect(await screen.findByText("Không tải được thông tin sản phẩm.")).toBeInTheDocument();
    routes[`GET /api/v1/products/${ID}`] = () => json(DETAIL);
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await loaded()).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Đóng" }));
    expect(screen.getByRole("link", { name: "Gucci Flora" })).toBeInTheDocument();
  });
});

describe("Detail page", () => {
  it("shows the stored values, margins and labels (AC-020-52, -54, -55, -57, -59)", async () => {
    renderWithProviders(<ProductDetailScreen />);
    await loaded();
    expect(valueOf("Mã")).toHaveTextContent("S4G05F03EDP50WC");
    expect(valueOf("Mã vạch")).toHaveTextContent("3616307101332");
    expect(valueOf("Mã sản phẩm cha")).toHaveTextContent("G05F03EDP");
    expect(valueOf("Danh mục")).toHaveTextContent("Set Nước Hoa");
    expect(valueOf("Loại sản phẩm")).toHaveTextContent("Sản phẩm");
    expect(valueOf("Đơn vị tính")).toHaveTextContent("Bộ");
    expect(valueOf("Ngày tạo")).toHaveTextContent("18/12/2026 17:05");
    expect(valueOf("Khối lượng")).toHaveTextContent("250 gr");
    expect(screen.getByText("Mới")).toBeInTheDocument();
    expect(valueOf("Giá bán")).toHaveTextContent("3.500.000 (Lãi: 37,14%)");
    expect(valueOf("Giá sỉ")).toHaveTextContent("2.480.000 (Lãi: 11,29%)");
    expect(valueOf("Giá vốn")).toHaveTextContent("1.930.000");
    expect(screen.getByRole("link", { name: "Thùy Ngân" })).toHaveAttribute("href", "/products/suppliers/s1/edit");
    const labels = within(screen.getByRole("region", { name: "Nhãn" }));
    expect(labels.getAllByRole("listitem")).toHaveLength(2);
    expect(labels.queryByRole("button")).not.toBeInTheDocument();
  });

  it.each([
    ["selling", true, "Đang bán"],
    ["discontinued", false, "Ngừng bán"],
  ])("shows the status badge of a %s product (AC-020-41)", async (status, isActive, label) => {
    routes[`GET /api/v1/products/${ID}`] = () => json({ ...DETAIL, status, isActive });
    renderWithProviders(<ProductDetailScreen />);
    await loaded();
    expect(screen.getByText("Trạng thái:", { selector: "p" })).toHaveTextContent(`Trạng thái: ${label}`);
  });

  // "Bán" on/off is the list badge (PO accepted it as the switch); it follows `isActive`.
  it.each([
    ["new", true, "Đang bán", "Ngừng bán"],
    ["selling", true, "Đang bán", "Ngừng bán"],
    ["discontinued", false, "Ngừng bán", "Đang bán"],
  ])("lists a %s product with the matching 'Bán' badge (AC-020-41)", async (status, isActive, shown, hidden) => {
    routes["GET /api/v1/products"] = () =>
      json({ items: [{ ...LIST_ITEM, status, isActive }], page: 1, pageSize: 20, totalCount: 1, depotId: null });
    renderWithProviders(<ProductListScreen />);
    const row = (await screen.findByRole("link", { name: "Gucci Flora" })).closest("tr")!;
    expect(within(row).getByText(shown)).toBeInTheDocument();
    expect(within(row).queryByText(hidden)).not.toBeInTheDocument();
  });

  it("leaves unset values empty (AC-020-53, -56, -58)", async () => {
    routes[`GET /api/v1/products/${ID}`] = () =>
      json({
        ...DETAIL,
        barcode: null,
        parentId: null,
        parentCode: null,
        supplierId: null,
        supplierName: null,
        sellMarginPercent: -20,
        wholesalePrice: null,
        wholesaleMarginPercent: null,
        weightGrams: null,
      });
    renderWithProviders(<ProductDetailScreen />);
    await loaded();
    for (const label of ["Mã vạch", "Mã sản phẩm cha", "Thương hiệu", "Nhà cung cấp", "Người tạo", "Khối lượng", "Giá sỉ"]) {
      expect(valueOf(label)?.textContent).toBe("");
    }
    expect(valueOf("Giá bán")).toHaveTextContent("(Lãi: -20,00%)");
    expect(screen.queryByText(/null/)).not.toBeInTheDocument();
  });

  it("disables the unsupported tabs (AC-020-51)", async () => {
    renderWithProviders(<ProductDetailScreen />);
    await loaded();
    for (const name of [/^Khuyến mãi/, /^Website/, /^Lịch sử sửa/, /^XNK/, /^API/]) {
      const tab = screen.getByRole("tab", { name });
      expect(tab).toHaveAttribute("aria-disabled", "true");
      expect(tab).toHaveAttribute("title", "Chưa hỗ trợ");
    }
  });

  it("lists every store on 'Tồn kho', zero where there is no stock (AC-020-60)", async () => {
    renderWithProviders(<ProductDetailScreen />);
    await userEvent.click(await screen.findByRole("tab", { name: "Tồn kho" }));
    const cells = (name: RegExp) =>
      within(screen.getByRole("row", { name }))
        .getAllByRole("cell")
        .map((c) => c.textContent);
    await screen.findByRole("table");
    expect(cells(/Tây Sơn/)).toEqual(["10", "1", "2", "3", "7"]);
    expect(cells(/Cầu Giấy/)).toEqual(["0", "0", "0", "0", "0"]);
  });

  it("says a service has no stock and shows the empty image state (AC-020-60, -61)", async () => {
    routes[`GET /api/v1/products/${ID}`] = () => json({ ...DETAIL, productType: "service", stockByDepot: [] });
    renderWithProviders(<ProductDetailScreen />);
    await userEvent.click(await screen.findByRole("tab", { name: "Tồn kho" }));
    expect(screen.getByText("Không quản lý tồn kho")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Ảnh" }));
    expect(screen.getByText("Chưa có ảnh")).toBeInTheDocument();
  });

  it("shows the stored image, and no broken image when a legacy address fails (AC-020-61)", async () => {
    routes[`GET /api/v1/products/${ID}`] = () => json({ ...DETAIL, imageUrl: "https://example.test/a.png" });
    renderWithProviders(<ProductDetailScreen />);
    await userEvent.click(await screen.findByRole("tab", { name: "Ảnh" }));
    fireEvent.error(screen.getByRole("img", { name: "Ảnh của Gucci Flora" }));
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("Không tải được ảnh")).toBeInTheDocument();
  });

  it("fetches a stored file through EP-056 (AC-020-32, -61)", async () => {
    routes[`GET /api/v1/products/${ID}`] = () => json({ ...DETAIL, imageFileId: "file-1" });
    routes["GET /api/v1/product-files/file-1"] = () => new Response("x", { headers: { "Content-Type": "image/png" } });
    renderWithProviders(<ProductDetailScreen />);
    await userEvent.click(await screen.findByRole("tab", { name: "Ảnh" }));
    expect(await screen.findByRole("img", { name: "Ảnh của Gucci Flora" })).toHaveAttribute("src", "blob:image");
  });

  it("shows not found for an unknown id and for a malformed one (AC-020-63)", async () => {
    routes[`GET /api/v1/products/${ID}`] = () => problem(404);
    const view = renderWithProviders(<ProductDetailScreen />);
    expect(await screen.findByText("Không tìm thấy sản phẩm")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Quay lại danh sách sản phẩm" })).toHaveAttribute("href", "/products");
    view.unmount();

    routeId = "abc";
    renderWithProviders(<ProductDetailScreen />);
    expect(screen.getByText("Không tìm thấy sản phẩm")).toBeInTheDocument();
    expect(calls("/api/v1/products/abc")).toHaveLength(0);
  });
});

describe("Edit page", () => {
  it("fills the form from EP-008 and returns to the detail after saving (AC-020-44, -46, -47)", async () => {
    routes[`PUT /api/v1/products/${ID}`] = () => json(DETAIL);
    renderWithProviders(<ProductEditScreen />);
    expect(await screen.findByRole("textbox", { name: "Tên sản phẩm" })).toHaveValue("Gucci Flora");
    expect(screen.getByRole("combobox", { name: "Nhà cung cấp" })).toHaveValue("Thùy Ngân");
    expect(screen.queryByRole("textbox", { name: "Tồn đầu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/products/${ID}`));
  });

  it("retries a failed load (AC-020-39)", async () => {
    routes[`GET /api/v1/products/${ID}`] = () => problem(500);
    renderWithProviders(<ProductEditScreen />);
    expect(await screen.findByText("Không tải được thông tin sản phẩm.")).toBeInTheDocument();
    routes[`GET /api/v1/products/${ID}`] = () => json(DETAIL);
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("textbox", { name: "Tên sản phẩm" })).toHaveValue("Gucci Flora");
  });
});
