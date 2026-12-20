/**
 * REQ-020 flows across SCR-026, SCR-027 and SCR-005. The stubbed server keeps what the
 * screen sent, so the next screen is checked against it. Server rules (ordering, filtering,
 * stock) are the stub's, not proof of the backend.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import {
  CAU_GIAY,
  CHILD_ID,
  depotStock,
  json,
  listItem,
  page,
  PARENT_ID,
  problem,
  productDetail,
  PRODUCT_ID,
  stubProductApi,
  TAY_SON,
} from "../test-utils/product-api";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({ id: PRODUCT_ID }),
}));

import { ProductForm } from "@/features/product-form/ProductForm";
import { ProductDetailScreen } from "@/features/product-detail/ProductDetailScreen";
import { ProductEditScreen } from "@/features/product-detail/ProductEditScreen";
import { ProductListScreen } from "@/features/products/ProductListScreen";

const DETAIL_PATH = `/api/v1/products/${PRODUCT_ID}`;
const PARENT = listItem({ id: PARENT_ID, code: "P01", name: "Dòng Flora" });

let api: ReturnType<typeof stubProductApi>;
beforeEach(() => {
  push.mockClear();
  api = stubProductApi();
});
afterEach(() => vi.unstubAllGlobals());

const box = (name: string) => screen.getByRole("textbox", { name });
const combo = (name: string) => screen.getByRole("combobox", { name });
const save = () => userEvent.click(screen.getByRole("button", { name: "Lưu" }));
const valueOf = (label: string) => screen.getByText(`${label}:`, { selector: "dt" }).nextElementSibling;
const loaded = () => screen.findByRole("tab", { name: "Thông tin" });
const cellsOf = (name: RegExp) =>
  within(screen.getByRole("row", { name }))
    .getAllByRole("cell")
    .map((c) => c.textContent);

describe("Parent selection", () => {
  it(
    "searches, chooses, saves and shows the parent code on the child (AC-020-14)",
    async () => {
      let parentId: unknown = null;
      api.routes["GET /api/v1/products"] = () => page([PARENT]);
      api.routes["POST /api/v1/products"] = (_, init) => {
        parentId = (JSON.parse(init?.body as string) as { parentId: unknown }).parentId;
        return json(productDetail(), 201);
      };
      api.routes[`GET ${DETAIL_PATH}`] = () =>
        json(productDetail({ parentId, parentCode: parentId === PARENT_ID ? "P01" : null }));

      const form = renderWithProviders(<ProductForm />);
      await userEvent.type(box("Tên sản phẩm"), "Flora");
      await userEvent.type(combo("Sản phẩm cha"), "Dòng");
      await waitFor(() => expect(api.listParams()).toMatchObject({ q: "Dòng", parentChildMode: "parent" }));
      fireEvent.mouseDown(await screen.findByRole("option", { name: "Dòng Flora (P01)" }));
      expect(combo("Sản phẩm cha")).toHaveValue("Dòng Flora (P01)");
      await save();
      await waitFor(() => expect(push).toHaveBeenCalledWith("/products"));
      expect(parentId).toBe(PARENT_ID);
      form.unmount();

      renderWithProviders(<ProductDetailScreen />);
      await loaded();
      expect(valueOf("Mã sản phẩm cha")).toHaveTextContent("P01");
    },
    15_000,
  );

  it("does not offer a child or the edited product itself as parent (AC-020-15, -16)", async () => {
    const child = listItem({ id: CHILD_ID, code: "C01", name: "Biến thể con" });
    const self = listItem({ id: PRODUCT_ID, code: "S4G05", name: "Flora" });
    api.routes["GET /api/v1/products"] = (url) =>
      page(url.searchParams.get("parentChildMode") === "parent" ? [PARENT, self] : [PARENT, self, child]);
    api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail());

    renderWithProviders(<ProductEditScreen />);
    await userEvent.click(await screen.findByRole("combobox", { name: "Sản phẩm cha" }));
    expect(await screen.findByRole("option", { name: "Dòng Flora (P01)" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Biến thể con/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Flora (S4G05)" })).not.toBeInTheDocument();
  });
});

describe("Create, then list and detail", () => {
  /** A stub catalogue: newest first, with the opening stock in the chosen store only. */
  function catalogue() {
    const items: Array<{ name: string; code: string; depot: string | null; qty: number }> = [
      { name: "Sản phẩm cũ", code: "OLD", depot: null, qty: 0 },
    ];
    api.routes["POST /api/v1/products"] = (_, init) => {
      const body = JSON.parse(init?.body as string) as Record<string, unknown>;
      const item = {
        name: body.name as string,
        code: `SP0000${items.length}`,
        depot: (body.openingStockDepotId ?? null) as string | null,
        qty: (body.openingStockQuantity ?? 0) as number,
      };
      items.unshift(item);
      return json(productDetail({ name: item.name, code: item.code }), 201);
    };
    api.routes["GET /api/v1/products"] = (url) =>
      page(
        items.map((item) => {
          const depotId = url.searchParams.get("depotId");
          const qtyAvailable = depotId === null || depotId === item.depot ? item.qty : 0;
          return listItem({ id: item.code, code: item.code, name: item.name, qtyAvailable });
        }),
      );
    return items;
  }

  async function create(name: string, stock?: string) {
    const form = renderWithProviders(<ProductForm />);
    await userEvent.type(box("Tên sản phẩm"), name);
    if (stock) {
      await userEvent.type(box("Tồn đầu"), stock);
      await screen.findByRole("option", { name: "Tây Sơn" });
      await userEvent.selectOptions(combo("Cửa hàng"), TAY_SON);
    }
    push.mockClear();
    await save();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/products"));
    form.unmount();
  }

  it("lists the new product in the server's order, asking for no other sort (AC-020-5, -36)", async () => {
    catalogue();
    await create("Gucci Flora Test");
    renderWithProviders(<ProductListScreen />);
    await screen.findByRole("link", { name: "Gucci Flora Test" });
    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Gucci Flora Test");
    expect(rows[2]).toHaveTextContent("Sản phẩm cũ");
    expect(api.listParams()).toEqual({ page: "1", pageSize: "20" });
  });

  it("lists both products saved without a Mã, each with its own code (AC-020-10)", async () => {
    catalogue();
    await create("Thứ nhất");
    await create("Thứ hai");
    renderWithProviders(<ProductListScreen />);
    await screen.findByRole("link", { name: "Thứ hai" });
    expect(cellsOf(/Thứ nhất/)[0]).toBe("SP00001");
    expect(cellsOf(/Thứ hai/)[0]).toBe("SP00002");
  });

  it(
    "shows 12 available in the list for the store that got the opening stock (AC-020-23)",
    async () => {
      catalogue();
      await create("Flora", "12");
      renderWithProviders(<ProductListScreen />);
      await screen.findByRole("link", { name: "Flora" });
      await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
      const drawer = screen.getByRole("dialog");
      await userEvent.selectOptions(within(drawer).getByLabelText("Cửa hàng"), TAY_SON);
      await userEvent.click(within(drawer).getByRole("button", { name: "Lọc" }));
      await waitFor(() => expect(api.listParams().depotId).toBe(TAY_SON));
      await screen.findByRole("link", { name: "Flora" });
      expect(cellsOf(/Flora/)[3]).toBe("12");
    },
    15_000,
  );

  it("leaves the list and counter as they were after a rejected form (AC-020-38)", async () => {
    catalogue();
    const before = renderWithProviders(<ProductListScreen />);
    expect(await screen.findByText("1 - 1 / 1")).toBeInTheDocument();
    before.unmount();

    const form = renderWithProviders(<ProductForm />);
    await userEvent.type(box("Giá bán lẻ"), "-1");
    await save();
    expect(box("Giá bán lẻ")).toHaveValue("-1");
    expect(push).not.toHaveBeenCalled();
    expect(api.calls("POST", "/api/v1/products")).toHaveLength(0);
    form.unmount();

    renderWithProviders(<ProductListScreen />);
    expect(await screen.findByText("1 - 1 / 1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sản phẩm cũ" })).toBeInTheDocument();
  });
});

describe("Detail values", () => {
  it("shows the three prices and the weight (AC-020-17, -21)", async () => {
    api.routes[`GET ${DETAIL_PATH}`] = () =>
      json(productDetail({ purchasePrice: 2200000, sellPrice: 3500000, wholesalePrice: 2480000, weightGrams: 250 }));
    renderWithProviders(<ProductDetailScreen />);
    await loaded();
    expect(valueOf("Giá nhập")).toHaveTextContent("2.200.000");
    expect(valueOf("Giá bán")).toHaveTextContent("3.500.000");
    expect(valueOf("Giá sỉ")).toHaveTextContent("2.480.000");
    expect(valueOf("Khối lượng")).toHaveTextContent("250 gr");
  });

  it("shows opening stock per store (AC-020-23)", async () => {
    api.routes[`GET ${DETAIL_PATH}`] = () =>
      json(productDetail({ stockByDepot: [depotStock(TAY_SON, "Tây Sơn", 12)] }));
    renderWithProviders(<ProductDetailScreen />);
    await userEvent.click(await screen.findByRole("tab", { name: "Tồn kho" }));
    await screen.findByRole("row", { name: /Cầu Giấy/ });
    expect(cellsOf(/Tây Sơn/)[0]).toBe("12");
    expect(cellsOf(/Cầu Giấy/)[0]).toBe("0");
  });

  it("has labels but no 'Kênh bán' table and no '+' (AC-020-59)", async () => {
    api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail({ tags: ["Sale", "New"] }));
    renderWithProviders(<ProductDetailScreen />);
    await loaded();
    const labels = within(screen.getByRole("region", { name: "Nhãn" }));
    expect(labels.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Sale", "New"]);
    expect(labels.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText(/Kênh bán/)).not.toBeInTheDocument();
  });
});

describe("Edit, then detail", () => {
  /** PUT stores the sent body; GET returns it. */
  function stored() {
    let detail = productDetail();
    api.routes[`GET ${DETAIL_PATH}`] = () => json(detail);
    api.routes[`PUT ${DETAIL_PATH}`] = (_, init) => {
      const body = JSON.parse(init?.body as string) as Record<string, unknown>;
      if (body.code === "TAKEN") return problem(409, { code: ["Mã sản phẩm đã tồn tại."] });
      detail = productDetail({ name: body.name, sellPrice: body.sellPrice, code: body.code });
      return json(detail);
    };
  }

  it("shows the new name and price, with its own Mã and Mã vạch accepted (AC-020-45)", async () => {
    stored();
    const editor = renderWithProviders(<ProductEditScreen />);
    const name = await screen.findByRole("textbox", { name: "Tên sản phẩm" });
    await userEvent.clear(name);
    await userEvent.type(name, "Flora mới");
    await userEvent.clear(box("Giá bán lẻ"));
    await userEvent.type(box("Giá bán lẻ"), "4000000");
    await save();
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/products/${PRODUCT_ID}`));
    expect(api.bodies("PUT", DETAIL_PATH)[0]).toMatchObject({ code: "S4G05", barcode: "3616307101332" });
    editor.unmount();

    renderWithProviders(<ProductDetailScreen />);
    await loaded();
    expect(valueOf("Tên")).toHaveTextContent("Flora mới");
    expect(valueOf("Giá bán")).toHaveTextContent("4.000.000");
  });

  it("rejects another product's Mã on the field (AC-020-45)", async () => {
    stored();
    renderWithProviders(<ProductEditScreen />);
    const code = await screen.findByRole("textbox", { name: "Mã" });
    await userEvent.clear(code);
    await userEvent.type(code, "TAKEN");
    await save();
    await waitFor(() => expect(box("Mã")).toHaveAccessibleDescription("Mã sản phẩm đã tồn tại."));
    expect(push).not.toHaveBeenCalled();
  });
});

describe("List context and inactive references", () => {
  it("keeps the brand filter and page 2 after closing the detail with X (AC-020-3)", async () => {
    api.routes["GET /api/v1/products"] = () => page([listItem()], 40);
    api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail());
    renderWithProviders(<ProductListScreen />);
    await screen.findByRole("option", { name: "Gucci" });
    await userEvent.selectOptions(combo("Thương hiệu"), "b1");
    await screen.findByRole("link", { name: "Flora" });
    await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    expect(await screen.findByText("21 - 40 / 40")).toBeInTheDocument();
    const requests = api.calls("GET", "/api/v1/products").length;

    await userEvent.click(await screen.findByRole("link", { name: "Flora" }));
    const dialog = screen.getByRole("dialog");
    await within(dialog).findByRole("tab", { name: "Thông tin" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Đóng" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("21 - 40 / 40")).toBeInTheDocument();
    expect(combo("Thương hiệu")).toHaveValue("b1");
    expect(api.calls("GET", "/api/v1/products")).toHaveLength(requests);
    expect(api.listParams()).toMatchObject({ brandId: "b1", page: "2" });
  });

  it("does not offer an inactive brand but still names it in list and detail (AC-020-83)", async () => {
    const linked = { brandId: "b-old", brandName: "Hãng cũ", categoryId: "c-old", categoryName: "Mục cũ" };
    api.routes["GET /api/v1/products"] = () => page([listItem(linked)]);
    api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail(linked));
    renderWithProviders(<ProductListScreen />);
    await screen.findByRole("link", { name: "Flora" });
    expect(cellsOf(/Flora/)[2]).toBe("Hãng cũ");

    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    const brand = within(screen.getByRole("dialog")).getByRole("combobox", { name: "Thương hiệu" });
    await waitFor(() => expect(brand).toBeEnabled());
    await userEvent.click(brand);
    expect(
      within(screen.getByRole("listbox", { name: "Thương hiệu" }))
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Tất cả", "Gucci"]);
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");

    await userEvent.click(screen.getByRole("link", { name: "Flora" }));
    const dialog = screen.getByRole("dialog");
    await within(dialog).findByRole("tab", { name: "Thông tin" });
    expect(valueOf("Thương hiệu")).toHaveTextContent("Hãng cũ");
    expect(valueOf("Danh mục")).toHaveTextContent("Mục cũ");
  });

  it("keeps every product listed and shows the chosen store's quantity (AC-020-81)", async () => {
    api.routes["GET /api/v1/products"] = (url) => {
      const store = url.searchParams.get("depotId") === CAU_GIAY;
      return page([
        listItem({ id: "1", name: "Một", qtyAvailable: store ? 4 : 30 }),
        listItem({ id: "2", name: "Hai", qtyAvailable: store ? 0 : 7 }),
      ]);
    };
    renderWithProviders(<ProductListScreen />);
    await screen.findByRole("link", { name: "Một" });
    expect(cellsOf(/Một/)[3]).toBe("30");

    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    const drawer = screen.getByRole("dialog");
    await userEvent.selectOptions(within(drawer).getByLabelText("Cửa hàng"), CAU_GIAY);
    await userEvent.click(within(drawer).getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(api.listParams().depotId).toBe(CAU_GIAY));
    await waitFor(() => expect(cellsOf(/Một/)[3]).toBe("4"));
    expect(cellsOf(/Hai/)[3]).toBe("Hết hàng: 0");
    expect(screen.getByText("1 - 2 / 2")).toBeInTheDocument();
  });
});
