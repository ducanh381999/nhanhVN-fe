/**
 * SCR-026 coverage for the REQ-020 criteria left partial by QA (T-230-products-g4).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import { json, problem, productDetail, PRODUCT_ID, stubProductApi } from "../test-utils/product-api";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
}));

import { ProductForm } from "@/features/product-form/ProductForm";
import type { ProductDetail } from "@/features/product-form/types";

let api: ReturnType<typeof stubProductApi>;
beforeEach(() => {
  push.mockClear();
  api = stubProductApi();
});
afterEach(() => vi.unstubAllGlobals());

const box = (name: string) => screen.getByRole("textbox", { name });
const combo = (name: string) => screen.getByRole("combobox", { name });
const save = () => userEvent.click(screen.getByRole("button", { name: "Lưu" }));
const enterName = () => userEvent.type(box("Tên sản phẩm"), "Flora");
const posts = () => api.calls("POST", "/api/v1/products");
const posted = () => api.bodies("POST", "/api/v1/products")[0];
const optionsOf = (name: string) =>
  within(combo(name))
    .getAllByRole("option")
    .map((o) => o.textContent);
const pick = async (picker: string, option: string) => {
  await userEvent.click(combo(picker));
  fireEvent.mouseDown(await screen.findByRole("option", { name: option }));
};
const edit = (over: Record<string, unknown>) =>
  renderWithProviders(<ProductForm initialData={productDetail(over) as unknown as ProductDetail} />);

const IMAGE_INPUT = "Tệp ảnh sản phẩm";
const PREVIEW = "Ảnh sản phẩm đã chọn";
const choose = (file: File) => fireEvent.change(screen.getByLabelText(IMAGE_INPUT), { target: { files: [file] } });
const png = (name = "a.png") => new File(["png"], name, { type: "image/png" });
const uploads = () => api.calls("POST", "/api/v1/product-files");
const uploadOk = () => json({ id: "f1", contentType: "image/png", sizeBytes: 3 }, 201);

describe("Empty form and option lists", () => {
  it("starts with every field empty apart from the defaults (AC-020-2)", () => {
    renderWithProviders(<ProductForm />);
    for (const input of screen.getAllByRole("textbox")) expect(input).toHaveValue("");
    for (const name of ["Sản phẩm cha", "Danh mục", "Thương hiệu", "Nhà cung cấp"]) {
      expect(combo(name)).toHaveValue("");
    }
    expect(combo("Cửa hàng")).toHaveValue("");
    expect(combo("VAT giá nhập")).toHaveValue("");
    expect(combo("VAT giá bán")).toHaveValue("");
    expect(screen.queryByRole("list", { name: "Nhãn đã nhập" })).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("offers exactly the VAT rates, price modes, statuses and types (AC-020-20, -41, -42)", () => {
    renderWithProviders(<ProductForm />);
    for (const side of ["giá nhập", "giá bán"]) {
      expect(optionsOf(`VAT ${side}`)).toEqual(["VAT", "0%", "5%", "8%", "10%"]);
      expect(optionsOf(`Chế độ VAT ${side}`)).toEqual(["Giá chưa bao gồm VAT", "Giá đã bao gồm VAT"]);
      expect(combo(`Chế độ VAT ${side}`)).toHaveValue("excluded");
    }
    expect(within(combo("VAT giá bán")).getByRole("option", { name: "VAT" })).toHaveValue("");
    expect(optionsOf("Trạng thái")).toEqual(["Mới", "Đang bán", "Ngừng bán"]);
    expect(combo("Trạng thái")).toHaveValue("new");
    expect(optionsOf("Loại sản phẩm")).toEqual(["Sản phẩm", "Serial", "Combo", "Dịch vụ"]);
    expect(combo("Loại sản phẩm")).toHaveValue("standard");
  });

  it("hints at unsupported areas and has no household-business block (AC-020-37)", () => {
    renderWithProviders(<ProductForm />);
    for (const name of [/^Website/, /^Bảo hành/, /^Thuộc tính/, /^Tạo sản phẩm con/]) {
      expect(screen.getByRole("tab", { name })).toHaveAttribute("title", "Chưa hỗ trợ");
    }
    for (const name of ["Danh mục nội bộ", "Lấy số lượng đến số thập phân thứ"]) {
      expect(box(name)).toHaveAttribute("placeholder", "Chưa hỗ trợ");
    }
    expect(screen.queryByText(/hộ kinh doanh/i)).not.toBeInTheDocument();
  });

  it("sends the chosen status (AC-020-41)", async () => {
    renderWithProviders(<ProductForm />);
    await enterName();
    await userEvent.selectOptions(combo("Trạng thái"), "Ngừng bán");
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(posted().status).toBe("discontinued");
  });
});

describe("Pickers", () => {
  it.each([
    ["Thêm danh mục (mở tab mới)", "/products/categories/new"],
    ["Thêm nhà cung cấp (mở tab mới)", "/products/suppliers/new"],
  ])("opens '%s' at %s in a new tab (AC-020-30)", (name, href) => {
    renderWithProviders(<ProductForm />);
    const link = screen.getByRole("link", { name });
    expect(link).toHaveAttribute("href", href);
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("narrows by typing and saves the chosen category, brand and supplier (AC-020-27, -28)", async () => {
    api.routes["GET /api/v1/categories"] = () =>
      json({ items: [{ id: "c1", name: "Nước hoa" }, { id: "c2", name: "Son môi" }] });
    api.routes["GET /api/v1/brands"] = () => json({ items: [{ id: "b1", name: "Gucci" }, { id: "b2", name: "Dior" }] });
    api.routes["GET /api/v1/suppliers"] = () =>
      json({ items: [{ id: "s1", name: "Thùy Ngân" }, { id: "s2", name: "Minh Anh" }] });
    renderWithProviders(<ProductForm />);
    await enterName();

    for (const [picker, typed, match, other] of [
      ["Danh mục", "son", "Son môi", "Nước hoa"],
      ["Thương hiệu", "dio", "Dior", "Gucci"],
      ["Nhà cung cấp", "thùy", "Thùy Ngân", "Minh Anh"],
    ]) {
      await userEvent.type(combo(picker), typed);
      const option = await screen.findByRole("option", { name: match });
      expect(screen.queryByRole("option", { name: other })).not.toBeInTheDocument();
      fireEvent.mouseDown(option);
      expect(combo(picker)).toHaveValue(match);
    }
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(posted()).toMatchObject({ categoryId: "c2", brandId: "b2", supplierId: "s1" });
  });

  it("leaves category, brand, supplier and parent optional (AC-020-15, -28)", async () => {
    renderWithProviders(<ProductForm />);
    await enterName();
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(posted()).toMatchObject({ categoryId: null, brandId: null, supplierId: null, parentId: null });
  });

  it.each([
    ["Danh mục", "categories", /Thêm danh mục/],
    ["Nhà cung cấp", "suppliers", /Thêm nhà cung cấp/],
  ])(
    "keeps the form after '+' and offers a new %s on reopening (AC-020-30)",
    async (picker, resource, addLink) => {
      const items = [{ id: "1", name: "Mục cũ" }];
      api.routes[`GET /api/v1/${resource}`] = () => json({ items });
      renderWithProviders(<ProductForm />);
      await enterName();
      await userEvent.type(box("Giá nhập"), "1000");
      await userEvent.click(combo(picker));
      expect(await screen.findByRole("option", { name: "Mục cũ" })).toBeInTheDocument();

      await userEvent.click(screen.getByRole("link", { name: addLink }));
      expect(box("Tên sản phẩm")).toHaveValue("Flora");
      expect(box("Giá nhập")).toHaveValue("1.000");

      items.push({ id: "2", name: "Mục mới" });
      await userEvent.click(combo(picker));
      expect(await screen.findByRole("option", { name: "Mục mới" })).toBeInTheDocument();
    },
  );
});

describe("Prices, VAT, size and labels", () => {
  it("sends the three prices and the VAT choices without recalculating (AC-020-17, -19)", async () => {
    renderWithProviders(<ProductForm />);
    await enterName();
    await userEvent.type(box("Giá nhập"), "2200000");
    await userEvent.type(box("Giá bán lẻ"), "3500000");
    await userEvent.type(box("Giá bán sỉ"), "2480000");
    await userEvent.selectOptions(combo("Chế độ VAT giá bán"), "Giá đã bao gồm VAT");
    await userEvent.selectOptions(combo("VAT giá bán"), "10%");
    await userEvent.selectOptions(combo("VAT giá nhập"), "8%");
    expect(box("Giá bán lẻ")).toHaveValue("3.500.000");
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(posted()).toMatchObject({
      purchasePrice: 2200000,
      sellPrice: 3500000,
      wholesalePrice: 2480000,
      salePriceIncludesVat: true,
      saleVatRate: 10,
      purchasePriceIncludesVat: false,
      purchaseVatRate: 8,
    });
  });

  it("shows the stored VAT choices and size again and keeps them on save (AC-020-19, -21)", async () => {
    api.routes[`PUT /api/v1/products/${PRODUCT_ID}`] = () => json(productDetail());
    edit({
      sellPrice: 3500000,
      salePriceIncludesVat: true,
      saleVatRate: 10,
      purchaseVatRate: 0,
      lengthCm: 10.5,
      widthCm: 8,
      heightCm: 3,
      weightGrams: 250,
    });
    expect(combo("Chế độ VAT giá bán")).toHaveValue("included");
    expect(combo("VAT giá bán")).toHaveValue("10");
    expect(combo("Chế độ VAT giá nhập")).toHaveValue("excluded");
    expect(combo("VAT giá nhập")).toHaveValue("0");
    expect(box("Giá bán lẻ")).toHaveValue("3.500.000");
    expect(box("Chiều dài (cm)")).toHaveValue("10.5");
    expect(box("Chiều rộng (cm)")).toHaveValue("8");
    expect(box("Chiều cao (cm)")).toHaveValue("3");
    expect(box("Khối lượng (Gram)")).toHaveValue("250");
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(api.bodies("PUT", `/api/v1/products/${PRODUCT_ID}`)[0]).toMatchObject({
      sellPrice: 3500000,
      saleVatRate: 10,
      lengthCm: 10.5,
      widthCm: 8,
      heightCm: 3,
      weightGrams: 250,
    });
  });

  const SIZE = "Kích thước phải ≥ 0, tối đa 2 chữ số thập phân.";
  const WEIGHT = "Khối lượng phải là số nguyên gram từ 0 đến 9.999.999.";

  it.each([
    ["Chiều dài (cm)", "-1", SIZE],
    ["Chiều rộng (cm)", "abc", SIZE],
    ["Chiều cao (cm)", "1.234", SIZE],
    ["Khối lượng (Gram)", "-1", WEIGHT],
    ["Khối lượng (Gram)", "abc", WEIGHT],
    ["Khối lượng (Gram)", "2.5", WEIGHT],
    ["Khối lượng (Gram)", "10000000", WEIGHT],
  ])("rejects %s = %s on the field without saving (AC-020-22)", async (label, value, message) => {
    renderWithProviders(<ProductForm />);
    await enterName();
    await userEvent.type(box(label), value);
    await save();
    expect(box(label)).toHaveAccessibleDescription(message);
    expect(posts()).toHaveLength(0);
  });

  it("accepts zero for the size and weight fields (AC-020-22)", async () => {
    renderWithProviders(<ProductForm />);
    await enterName();
    for (const label of ["Chiều dài (cm)", "Chiều rộng (cm)", "Chiều cao (cm)", "Khối lượng (Gram)"]) {
      await userEvent.type(box(label), "0");
    }
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(posted()).toMatchObject({ lengthCm: 0, widthCm: 0, heightCm: 0, weightGrams: 0 });
  });

  it.each([
    ["a 21st label", "x", "Tối đa 20 nhãn."],
    ["a 101-character label", "a".repeat(101), "Mỗi nhãn từ 1 đến 100 ký tự."],
  ])("rejects %s with a message (AC-020-31)", (_, label, message) => {
    const tags = label.length > 100 ? [] : Array.from({ length: 20 }, (__, i) => `t${i}`);
    edit({ tags });
    fireEvent.change(box("Nhãn"), { target: { value: label } });
    fireEvent.click(screen.getByRole("button", { name: "Thêm nhãn" }));
    expect(box("Nhãn")).toHaveAccessibleDescription(message);
    expect(screen.queryByRole("button", { name: `Xóa nhãn ${label}` })).not.toBeInTheDocument();
  });
});

describe("Code and opening stock", () => {
  it("trims Mã and shows the duplicate error on it (AC-020-9)", async () => {
    api.routes["POST /api/v1/products"] = () => problem(409, { code: ["Mã sản phẩm đã tồn tại."] });
    renderWithProviders(<ProductForm />);
    await enterName();
    await userEvent.type(box("Mã"), "s4g05 ");
    await save();
    await waitFor(() => expect(box("Mã")).toHaveAccessibleDescription("Mã sản phẩm đã tồn tại."));
    expect(posted().code).toBe("s4g05");
    expect(push).not.toHaveBeenCalled();
  });

  it("leaves Mã to the server on two saves in a row and shows each result (AC-020-10, -35)", async () => {
    let next = 0;
    api.routes["POST /api/v1/products"] = () =>
      json({ id: PRODUCT_ID, name: "Flora", code: `SP0000${++next}` }, 201);
    renderWithProviders(<ProductForm />);
    await userEvent.click(screen.getByRole("radio", { name: "Thêm mới" }));
    for (const code of ["SP00001", "SP00002"]) {
      await enterName();
      expect(box("Mã")).toHaveValue("");
      await save();
      expect(await screen.findByText(new RegExp(`mã ${code}`))).toBeInTheDocument();
      // The form is remounted after a save, with the default radio again.
      await userEvent.click(screen.getByRole("radio", { name: "Thêm mới" }));
    }
    expect(api.bodies("POST", "/api/v1/products").map((b) => b.code)).toEqual([null, null]);
  });

  it.each(["1.5", "abc", "-1"])("rejects Tồn đầu = %s without saving (AC-020-25)", async (value) => {
    renderWithProviders(<ProductForm />);
    await enterName();
    await userEvent.type(box("Tồn đầu"), value);
    await save();
    expect(box("Tồn đầu")).toHaveAccessibleDescription("Tồn đầu phải là số nguyên ≥ 0.");
    expect(posts()).toHaveLength(0);
  });

  it("accepts Tồn đầu 0 (AC-020-25)", async () => {
    renderWithProviders(<ProductForm />);
    await enterName();
    await userEvent.type(box("Tồn đầu"), "0");
    await screen.findByRole("option", { name: "Tây Sơn" });
    await userEvent.selectOptions(combo("Cửa hàng"), "Tây Sơn");
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(posted().openingStockQuantity).toBe(0);
  });
});

describe("Failed saves", () => {
  it("keeps everything entered after a server error (AC-020-39)", async () => {
    api.routes["POST /api/v1/products"] = () => problem(500);
    renderWithProviders(<ProductForm />);
    await enterName();
    await userEvent.type(box("Mã"), "ABC");
    await userEvent.type(box("Giá bán lẻ"), "5000");
    await userEvent.type(box("Nhãn"), "Sale{Enter}");
    await pick("Thương hiệu", "Gucci");
    await save();
    expect(await screen.findByText("Không thể lưu sản phẩm. Vui lòng thử lại.")).toBeInTheDocument();
    expect(box("Tên sản phẩm")).toHaveValue("Flora");
    expect(box("Mã")).toHaveValue("ABC");
    expect(box("Giá bán lẻ")).toHaveValue("5.000");
    expect(combo("Thương hiệu")).toHaveValue("Gucci");
    expect(screen.getByRole("button", { name: "Xóa nhãn Sale" })).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("Product image", () => {
  it.each([
    ["SVG", new File(["<svg/>"], "a.svg", { type: "image/svg+xml" }), "Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP."],
    ["GIF", new File(["GIF89a"], "a.gif", { type: "image/gif" }), "Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP."],
    ["PDF", new File(["%PDF"], "a.pdf", { type: "application/pdf" }), "Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP."],
    ["2 MB + 1", new File([new Uint8Array(2_097_153)], "a.png", { type: "image/png" }), "Ảnh tối đa 2 MB."],
  ])("rejects a %s file and leaves the form unchanged (AC-020-33)", async (_, file, message) => {
    renderWithProviders(<ProductForm />);
    await enterName();
    choose(file);
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(uploads()).toHaveLength(0);
    expect(box("Tên sản phẩm")).toHaveValue("Flora");
  });

  it("accepts a file of exactly 2 MB (AC-020-33)", async () => {
    api.routes["POST /api/v1/product-files"] = uploadOk;
    renderWithProviders(<ProductForm />);
    choose(new File([new Uint8Array(2_097_152)], "a.png", { type: "image/png" }));
    expect(await screen.findByRole("img", { name: PREVIEW })).toBeInTheDocument();
    expect(uploads()).toHaveLength(1);
  });

  it.each([
    [
      "content rejected by the server",
      () => problem(400, { file: ["Nội dung tệp không phải ảnh hợp lệ."] }),
      "Nội dung tệp không phải ảnh hợp lệ.",
    ],
    ["413", () => new Response("Payload Too Large", { status: 413 }), "Ảnh tối đa 2 MB."],
    ["500", () => problem(500), "Không tải được tệp. Vui lòng thử lại."],
  ])("shows the upload error (%s) and keeps the earlier image (AC-020-33)", async (_, failure, message) => {
    api.routes["POST /api/v1/product-files"] = uploadOk;
    renderWithProviders(<ProductForm />);
    await enterName();
    choose(png());
    await screen.findByRole("img", { name: PREVIEW });

    api.routes["POST /api/v1/product-files"] = failure;
    choose(png("renamed.png"));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: PREVIEW })).toBeInTheDocument();
    expect(box("Tên sản phẩm")).toHaveValue("Flora");

    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(posted().imageFileId).toBe("f1");
  });

  it("shows a save error about the image on the image area (AC-020-33)", async () => {
    api.routes["POST /api/v1/products"] = () => problem(400, { imageFileId: ["Tệp ảnh không tồn tại."] });
    renderWithProviders(<ProductForm />);
    await enterName();
    await save();
    expect(await screen.findByText("Tệp ảnh không tồn tại.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload ảnh sản phẩm" })).toHaveAccessibleDescription(
      "Tệp ảnh không tồn tại.",
    );
  });

  it("fills parent, supplier, labels, stored image and price modes when editing (AC-020-44)", async () => {
    api.routes["GET /api/v1/product-files/stored-ok"] = () =>
      new Response("x", { headers: { "Content-Type": "image/png" } });
    edit({
      parentId: "0194c000-0000-7000-8000-000000000009",
      parentCode: "P01",
      parentName: "Dòng Flora",
      supplierId: "s1",
      supplierName: "Thùy Ngân",
      tags: ["Sale", "New"],
      imageFileId: "stored-ok",
      purchasePriceIncludesVat: true,
      salePriceIncludesVat: true,
    });
    expect(combo("Sản phẩm cha")).toHaveValue("Dòng Flora (P01)");
    expect(combo("Nhà cung cấp")).toHaveValue("Thùy Ngân");
    expect(screen.getByRole("button", { name: "Xóa nhãn Sale" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xóa nhãn New" })).toBeInTheDocument();
    expect(combo("Chế độ VAT giá nhập")).toHaveValue("included");
    expect(combo("Chế độ VAT giá bán")).toHaveValue("included");
    expect(await screen.findByRole("img", { name: PREVIEW })).toHaveAttribute("src", "blob:local");
    expect(api.calls("GET", "/api/v1/product-files/stored-ok")).toHaveLength(1);
  });

  it("says when the stored image cannot be previewed and keeps it on save (AC-020-44)", async () => {
    api.routes[`PUT /api/v1/products/${PRODUCT_ID}`] = () => json(productDetail());
    edit({ imageFileId: "stored-missing" });
    expect(await screen.findByText("Chưa xem được ảnh")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    await save();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(api.bodies("PUT", `/api/v1/products/${PRODUCT_ID}`)[0].imageFileId).toBe("stored-missing");
  });
});
