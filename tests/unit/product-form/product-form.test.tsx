/**
 * SCR-026 product form and the "Thêm mới" entry point (REQ-020 create-form criteria).
 * `fetch` is stubbed here only, with responses shaped as products-write-api v1.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
}));

import { ProductForm } from "@/features/product-form/ProductForm";
import { ProductListScreen } from "@/features/products/ProductListScreen";
import type { ProductDetail } from "@/features/product-form/types";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const problem = (status: number, errors?: Record<string, string[]>) =>
  json({ type: "", title: "Error", status, traceId: "t", errors }, status);

type Handler = () => Response;
let routes: Record<string, Handler> = {};
let fetchMock: ReturnType<typeof vi.fn>;

const calls = (method: string, path: string) =>
  fetchMock.mock.calls.filter(
    (c) =>
      ((c[1] as RequestInit | undefined)?.method ?? "GET") === method && String(c[0]).split("?")[0].endsWith(path),
  ) as Array<[string, RequestInit]>;
const bodyOf = (call: [string, RequestInit]) => JSON.parse(call[1].body as string) as Record<string, unknown>;

beforeEach(() => {
  push.mockClear();
  routes = {
    "GET /api/v1/depots": () => json({ items: [{ id: "d1", code: "TS", name: "Tây Sơn", type: "store" }] }),
    "GET /api/v1/categories": () => json({ items: [{ id: "c1", code: null, name: "Nước hoa", parentId: null }] }),
    "GET /api/v1/brands": () => json({ items: [{ id: "b1", code: null, name: "Gucci" }] }),
    "GET /api/v1/suppliers": () => json({ items: [{ id: "s1", code: null, name: "Thùy Ngân" }] }),
    "GET /api/v1/products": () => json({ items: [], page: 1, pageSize: 20, totalCount: 0, depotId: null }),
    "POST /api/v1/products": () => json({ id: "p9", name: "Flora", code: "SP00001" }, 201),
  };
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(url).split("?")[0].replace(/^.*(\/api\/)/, "$1")}`;
    return routes[key] ? routes[key]() : problem(404);
  });
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => "blob:local");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

const box = (name: string) => screen.getByRole("textbox", { name });
const combo = (name: string) => screen.getByRole("combobox", { name });
const save = () => userEvent.click(screen.getByRole("button", { name: "Lưu" }));
const enterName = () => userEvent.type(box("Tên sản phẩm"), "Flora");

describe("Product list entry point", () => {
  it("has a 'Thêm mới' link to the create form (AC-020-1, -2)", () => {
    renderWithProviders(<ProductListScreen />);
    expect(screen.getByRole("link", { name: "Thêm mới" })).toHaveAttribute("href", "/products/new");
  });
});

describe("ProductForm create", () => {
  it("shows the defaults and disables the unsupported areas (AC-020-2, -37)", () => {
    renderWithProviders(<ProductForm />);
    expect(combo("Loại sản phẩm")).toHaveValue("standard");
    expect(combo("Trạng thái")).toHaveValue("new");
    expect(screen.getByRole("radio", { name: "Danh sách sản phẩm" })).toBeChecked();
    for (const name of [/^Website/, /^Bảo hành/, /^Thuộc tính/, /^Tạo sản phẩm con/]) {
      expect(screen.getByRole("tab", { name })).toBeDisabled();
    }
    expect(box("Danh mục nội bộ")).toBeDisabled();
    expect(box("Lấy số lượng đến số thập phân thứ")).toBeDisabled();
    expect(screen.queryByRole("radio", { name: /mã vạch/i })).not.toBeInTheDocument();
  });

  it("does not call the API when Tên is blank (AC-020-6)", async () => {
    renderWithProviders(<ProductForm />);
    await save();
    expect(screen.getByText("Vui lòng nhập tên sản phẩm.")).toBeInTheDocument();
    expect(calls("POST", "/api/v1/products")).toHaveLength(0);
  });

  it("saves a name-only product and returns to the list (AC-020-5, -36)", async () => {
    renderWithProviders(<ProductForm />);
    await enterName();
    await save();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/products"));
    expect(bodyOf(calls("POST", "/api/v1/products")[0])).toMatchObject({
      name: "Flora",
      productType: "standard",
      status: "new",
      code: null,
      barcode: null,
      tags: [],
      sellPrice: null,
    });
  });

  it("keeps an empty form open with 'Thêm mới' (AC-020-35)", async () => {
    renderWithProviders(<ProductForm />);
    await enterName();
    await userEvent.click(screen.getByRole("radio", { name: "Thêm mới" }));
    await save();
    expect(await screen.findByText(/Đã thêm sản phẩm "Flora"/)).toBeInTheDocument();
    expect(box("Tên sản phẩm")).toHaveValue("");
    expect(push).not.toHaveBeenCalled();
  });

  it("sends prices, supplier, stock and de-duplicated labels (AC-020-17, -23, -27, -31)", async () => {
    renderWithProviders(<ProductForm />);
    await enterName();
    await userEvent.type(box("Giá nhập"), "2200000");
    await userEvent.tab();
    expect(box("Giá nhập")).toHaveValue("2.200.000");
    for (const label of ["Sale", "sale ", "New"]) await userEvent.type(box("Nhãn"), `${label}{Enter}`);
    await userEvent.click(combo("Nhà cung cấp"));
    fireEvent.mouseDown(await screen.findByRole("option", { name: "Thùy Ngân" }));
    await userEvent.type(box("Tồn đầu"), "12");
    await screen.findByRole("option", { name: "Tây Sơn" });
    await userEvent.selectOptions(combo("Cửa hàng"), "d1");
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(bodyOf(calls("POST", "/api/v1/products")[0])).toMatchObject({
      purchasePrice: 2200000,
      tags: ["Sale", "New"],
      supplierId: "s1",
      openingStockQuantity: 12,
      openingStockDepotId: "d1",
    });
  });

  it("asks for a store and clears stock for a service (AC-020-24, -26)", async () => {
    renderWithProviders(<ProductForm />);
    await enterName();
    await userEvent.type(box("Tồn đầu"), "1");
    await save();
    expect(screen.getByText("Vui lòng chọn cửa hàng.")).toBeInTheDocument();
    await userEvent.selectOptions(combo("Loại sản phẩm"), "service");
    expect(box("Tồn đầu")).toBeDisabled();
    expect(box("Tồn đầu")).toHaveValue("");
    expect(combo("Cửa hàng")).toBeDisabled();
  });

  it("shows duplicate errors on their fields and keeps the input (AC-020-9, -12)", async () => {
    routes["POST /api/v1/products"] = () =>
      problem(409, { code: ["Mã sản phẩm đã tồn tại."], barcode: ["Mã vạch đã tồn tại."] });
    renderWithProviders(<ProductForm />);
    await enterName();
    await save();
    expect(await screen.findByText("Mã sản phẩm đã tồn tại.")).toBeInTheDocument();
    expect(screen.getByText("Mã vạch đã tồn tại.")).toBeInTheDocument();
    expect(box("Tên sản phẩm")).toHaveValue("Flora");
    expect(push).not.toHaveBeenCalled();
  });

  it("shows a generic message with retry on a server error (AC-020-39)", async () => {
    routes["POST /api/v1/products"] = () => problem(500);
    renderWithProviders(<ProductForm />);
    await enterName();
    await save();
    expect(await screen.findByText("Không thể lưu sản phẩm. Vui lòng thử lại.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(calls("POST", "/api/v1/products")).toHaveLength(2));
    expect(box("Tên sản phẩm")).toHaveValue("Flora");
  });

  it("disables only the picker whose list failed (AC-020-40)", async () => {
    routes["GET /api/v1/categories"] = () => problem(500);
    renderWithProviders(<ProductForm />);
    expect(await screen.findByText("Không tải được danh sách danh mục.")).toBeInTheDocument();
    expect(combo("Danh mục")).toBeDisabled();
    expect(combo("Thương hiệu")).toBeEnabled();
    await enterName();
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
  });

  it("quick-adds a brand, selects it and reports a duplicate (AC-020-29)", async () => {
    let attempt = 0;
    routes["POST /api/v1/brands"] = () =>
      ++attempt === 1 ? problem(409, { name: ["Thương hiệu đã tồn tại."] }) : json({ id: "b2", code: null, name: "Apa" }, 201);
    renderWithProviders(<ProductForm />);
    await userEvent.click(screen.getByRole("button", { name: "Thêm thương hiệu" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Tên thương hiệu" }), "Apa");
    await userEvent.click(within(dialog).getByRole("button", { name: "Thêm" }));
    expect(await within(dialog).findByText("Thương hiệu đã tồn tại.")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Thêm" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(combo("Thương hiệu")).toHaveValue("Apa");
  });

  it("opens the category and supplier screens in a new tab (AC-020-30)", () => {
    renderWithProviders(<ProductForm />);
    expect(screen.getByRole("link", { name: /Thêm danh mục/ })).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: /Thêm nhà cung cấp/ })).toHaveAttribute("target", "_blank");
  });

  it("offers only parent products (AC-020-15)", async () => {
    renderWithProviders(<ProductForm />);
    await userEvent.click(combo("Sản phẩm cha"));
    await waitFor(() => expect(calls("GET", "/api/v1/products")).toHaveLength(1));
    expect(String(calls("GET", "/api/v1/products")[0][0])).toContain("parentChildMode=parent");
  });

  it("rejects a wrong file without uploading and sends the id of a good one (AC-020-32, -33)", async () => {
    routes["POST /api/v1/product-files"] = () => json({ id: "f1", contentType: "image/png", sizeBytes: 3 }, 201);
    renderWithProviders(<ProductForm />);
    const input = screen.getByLabelText("Tệp ảnh sản phẩm");
    fireEvent.change(input, { target: { files: [new File(["x"], "a.gif", { type: "image/gif" })] } });
    expect(screen.getByText("Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.")).toBeInTheDocument();
    expect(calls("POST", "/api/v1/product-files")).toHaveLength(0);

    fireEvent.change(input, { target: { files: [new File(["png"], "a.png", { type: "image/png" })] } });
    expect(await screen.findByRole("img", { name: "Ảnh sản phẩm đã chọn" })).toBeInTheDocument();
    await enterName();
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(bodyOf(calls("POST", "/api/v1/products")[0]).imageFileId).toBe("f1");
  });
});

describe("ProductForm edit (reused by T-228)", () => {
  const detail = {
    id: "p1",
    code: "S4G05",
    barcode: null,
    name: "Flora",
    imageUrl: null,
    imageFileId: null,
    unit: "Bộ",
    sellPrice: 3500000,
    purchasePrice: null,
    wholesalePrice: null,
    productType: "standard",
    status: "selling",
    categoryId: null,
    categoryName: null,
    brandId: "b-old",
    brandName: "Đã ngừng",
    supplierId: null,
    supplierName: null,
    parentId: null,
    parentCode: null,
    parentName: null,
    tags: ["Sale"],
    purchasePriceIncludesVat: false,
    salePriceIncludesVat: true,
    purchaseVatRate: null,
    saleVatRate: 8,
    lengthCm: 10.5,
    widthCm: null,
    heightCm: null,
    weightGrams: 250,
  } as unknown as ProductDetail;

  it("fills stored values, hides stock and returns to the detail (AC-020-46, -47)", async () => {
    routes["PUT /api/v1/products/p1"] = () => json(detail);
    renderWithProviders(<ProductForm initialData={detail} />);
    expect(box("Mã")).toHaveValue("S4G05");
    expect(box("Giá bán lẻ")).toHaveValue("3.500.000");
    expect(combo("Thương hiệu")).toHaveValue("Đã ngừng");
    expect(screen.queryByRole("textbox", { name: "Tồn đầu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    await save();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/products/p1"));
    expect(bodyOf(calls("PUT", "/api/v1/products/p1")[0])).toMatchObject({
      brandId: "b-old",
      saleVatRate: 8,
      salePriceIncludesVat: true,
      weightGrams: 250,
      tags: ["Sale"],
    });
  });
});
