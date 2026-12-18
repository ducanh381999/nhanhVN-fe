/**
 * SCR-025 category form: create/edit, parent picker, tags, file upload, server errors
 * (AC-019-10, -12..28, -42..49, -53). `fetch` is stubbed here only; the editor runs for real.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({ id: "c1" }),
}));

import { CategoryForm } from "@/features/category-form/CategoryForm";
import { CategoryEditScreen } from "@/features/category-form/CategoryEditScreen";
import type { CategoryDetail } from "@/features/categories/types";

const detail: CategoryDetail = {
  id: "c1",
  code: "NH",
  name: "Nước hoa",
  parentId: null,
  status: "inactive",
  displayOrder: 5,
  imageFileId: "f-img",
  iconFileId: null,
  parentName: null,
  parentStatus: null,
  showOnHome: true,
  description: "Mô tả ngắn",
  tags: ["Sale", "New"],
  metaTitle: "Tiêu đề",
  metaDescription: "Mô tả trang",
  metaKeywords: "a, b",
  contentHtml: "<p>Xin chào</p>",
  createdAt: "2026-12-18T02:00:00.000Z",
  updatedAt: "2026-12-18T02:00:00.000Z",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;
let routes: Array<{ method: string; test: (url: string) => boolean; handler: Handler }> = [];
let fetchMock: ReturnType<typeof vi.fn>;

function on(method: string, test: string | RegExp | ((url: string) => boolean), handler: Handler) {
  const fn =
    typeof test === "function"
      ? test
      : typeof test === "string"
        ? (u: string) => u.split("?")[0].endsWith(test)
        : (u: string) => test.test(u);
  routes.push({ method, test: fn, handler });
}

const callsTo = (method: string, suffix: string) =>
  fetchMock.mock.calls.filter(
    (c) => ((c[1] as RequestInit | undefined)?.method ?? "GET") === method && String(c[0]).split("?")[0].endsWith(suffix),
  ) as Array<[string, RequestInit]>;

const bodyOf = (call: [string, RequestInit]) => JSON.parse(call[1].body as string) as Record<string, unknown>;

const parentOptions = [
  { id: "p1", code: "A", name: "Alpha", parentId: null },
  { id: "p2", code: "B", name: "Beta", parentId: null },
  { id: "p3", code: "G", name: "Gamma", parentId: null },
];

beforeEach(() => {
  push.mockClear();
  routes = [];
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const hit = routes.find((r) => r.method === method && r.test(String(url)));
    return hit ? hit.handler(String(url), init) : json({});
  });
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => "blob:local");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

const nameInput = () => screen.getByLabelText(/^Tên\*?$/, { selector: "input" });
const codeInput = () => screen.getByLabelText(/^Mã\*?$/, { selector: "input" });
const parentBox = () => screen.getByRole("combobox", { name: /Chọn danh mục cha/ });
const save = () => userEvent.click(screen.getByRole("button", { name: "Lưu" }));

describe("CategoryForm create", () => {
  it("shows the four cards, the status select in the first card, and the defaults (AC-019-10, -12)", () => {
    renderWithProviders(<CategoryForm />);
    for (const h of ["Thông tin", "Meta tag", "Ảnh", "Mô tả chi tiết"]) {
      expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    }
    expect(screen.getByLabelText("Trạng thái")).toHaveValue("active");
    expect(screen.getByLabelText("Hiển thị trang chủ")).toHaveValue("no");
    expect(screen.getByRole("button", { name: "Lưu" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hủy" })).toBeInTheDocument();
    for (const l of ["Thứ tự", "Tiêu đề trang", "Từ khóa trang", "Tag website"]) {
      expect(screen.getByLabelText(l)).toBeInTheDocument();
    }
  });

  it("requires Tên and Mã and does not call the API", async () => {
    renderWithProviders(<CategoryForm />);
    await save();
    expect(await screen.findByText(/Tên danh mục là bắt buộc/)).toBeInTheDocument();
    expect(screen.getByText(/Mã danh mục là bắt buộc/)).toBeInTheDocument();
    expect(callsTo("POST", "/api/v1/categories")).toHaveLength(0);
  });

  it("treats a spaces-only name as empty", async () => {
    renderWithProviders(<CategoryForm />);
    await userEvent.type(nameInput(), "   ");
    await userEvent.type(codeInput(), "X");
    await save();
    expect(await screen.findByText(/Tên danh mục là bắt buộc/)).toBeInTheDocument();
  });

  it("rejects an invalid Thứ tự", async () => {
    renderWithProviders(<CategoryForm />);
    await userEvent.type(nameInput(), "A");
    await userEvent.type(codeInput(), "A");
    await userEvent.type(screen.getByLabelText("Thứ tự"), "10000");
    await save();
    expect(await screen.findByText(/Thứ tự phải là số nguyên từ 0 đến 9999/)).toBeInTheDocument();
    expect(callsTo("POST", "/api/v1/categories")).toHaveLength(0);
  });

  it("rejects text over the length limits", async () => {
    renderWithProviders(<CategoryForm />);
    await userEvent.type(nameInput(), "A");
    await userEvent.type(codeInput(), "A");
    await userEvent.click(screen.getByLabelText("Tiêu đề trang"));
    await userEvent.paste("x".repeat(256));
    await save();
    expect(await screen.findByText(/Tiêu đề trang không được vượt quá 255/)).toBeInTheDocument();
  });

  it("creates with defaults, null optionals and returns to the list", async () => {
    on("POST", "/api/v1/categories", () => json({ ...detail }, 201));
    renderWithProviders(<CategoryForm />);
    await userEvent.type(nameInput(), "  Nước hoa mini ");
    await userEvent.type(codeInput(), "M1");
    await save();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/products/categories"));
    const [call] = callsTo("POST", "/api/v1/categories");
    expect(bodyOf(call)).toEqual({
      name: "Nước hoa mini",
      code: "M1",
      parentId: null,
      status: "active",
      showOnHome: false,
      displayOrder: null,
      description: null,
      tags: [],
      metaTitle: null,
      metaDescription: null,
      metaKeywords: null,
      imageFileId: null,
      iconFileId: null,
      contentHtml: null,
    });
  });

  it("Hủy returns to the list without calling the API", async () => {
    renderWithProviders(<CategoryForm />);
    await userEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(push).toHaveBeenCalledWith("/products/categories");
    expect(callsTo("POST", "/api/v1/categories")).toHaveLength(0);
  });

  it("shows 409 errors inline on Mã and Tên and keeps the input (AC-019-14, -15)", async () => {
    on("POST", "/api/v1/categories", () =>
      json(
        {
          title: "Conflict",
          status: 409,
          traceId: "t",
          errors: {
            code: ["Mã danh mục đã tồn tại."],
            name: ["Tên danh mục đã tồn tại trong cùng danh mục cha."],
          },
        },
        409,
      ),
    );
    renderWithProviders(<CategoryForm />);
    await userEvent.type(nameInput(), "Trùng");
    await userEvent.type(codeInput(), "DUP");
    await save();
    expect(await screen.findByText("Mã danh mục đã tồn tại.")).toBeInTheDocument();
    expect(screen.getByText("Tên danh mục đã tồn tại trong cùng danh mục cha.")).toBeInTheDocument();
    expect(nameInput()).toHaveValue("Trùng");
    expect(codeInput()).toHaveValue("DUP");
    expect(push).not.toHaveBeenCalled();
  });

  it("keeps the input and shows a generic message on a 500 (AC-019-53)", async () => {
    on("POST", "/api/v1/categories", () => json({ title: "boom", status: 500, traceId: "t" }, 500));
    renderWithProviders(<CategoryForm />);
    await userEvent.type(nameInput(), "Giữ lại");
    await userEvent.type(codeInput(), "K1");
    await save();
    expect(await screen.findByText("Không thể lưu danh mục. Vui lòng thử lại.")).toBeInTheDocument();
    expect(nameInput()).toHaveValue("Giữ lại");
    expect(screen.queryByText("boom")).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it("maps a 400 on parentId, tags and contentHtml to their fields", async () => {
    on("POST", "/api/v1/categories", () =>
      json(
        {
          title: "x",
          status: 400,
          traceId: "t",
          errors: {
            parentId: ["Danh mục cha đã ngừng hoạt động."],
            tags: ["Tối đa 20 tag."],
            contentHtml: ["Mô tả chi tiết vượt quá 100.000 ký tự."],
          },
        },
        400,
      ),
    );
    renderWithProviders(<CategoryForm />);
    await userEvent.type(nameInput(), "A");
    await userEvent.type(codeInput(), "A");
    await save();
    expect(await screen.findByText("Danh mục cha đã ngừng hoạt động.")).toBeInTheDocument();
    expect(screen.getByText("Tối đa 20 tag.")).toBeInTheDocument();
    expect(screen.getByText("Mô tả chi tiết vượt quá 100.000 ký tự.")).toBeInTheDocument();
  });
});

describe("tags (AC-019-20)", () => {
  it("adds on Enter and comma, trims, de-duplicates ignoring case, and removes", async () => {
    on("POST", "/api/v1/categories", () => json({ ...detail }, 201));
    renderWithProviders(<CategoryForm />);
    const tagBox = screen.getByLabelText("Tag website");
    await userEvent.type(tagBox, " Sale {Enter}");
    await userEvent.type(tagBox, "sale{Enter}");
    await userEvent.type(tagBox, "New,");
    const list = screen.getByRole("list", { name: /Tag website đã nhập/ });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getByText("Sale")).toBeInTheDocument();
    expect(within(list).getByText("New")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Xóa tag New" }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);

    await userEvent.type(nameInput(), "A");
    await userEvent.type(codeInput(), "A");
    await save();
    await waitFor(() => expect(callsTo("POST", "/api/v1/categories")).toHaveLength(1));
    expect(bodyOf(callsTo("POST", "/api/v1/categories")[0]).tags).toEqual(["Sale"]);
  });

  it("Enter in the tag box does not submit the form", async () => {
    renderWithProviders(<CategoryForm />);
    await userEvent.type(screen.getByLabelText("Tag website"), "x{Enter}");
    expect(callsTo("POST", "/api/v1/categories")).toHaveLength(0);
    expect(screen.queryByText(/Tên danh mục là bắt buộc/)).toBeNull();
  });

  it("blocks save with more than 20 tags", async () => {
    renderWithProviders(<CategoryForm />);
    const tagBox = screen.getByLabelText("Tag website");
    for (let i = 0; i < 21; i++) await userEvent.type(tagBox, `t${i}{Enter}`);
    await userEvent.type(nameInput(), "A");
    await userEvent.type(codeInput(), "A");
    await save();
    expect(await screen.findByText("Tối đa 20 tag.")).toBeInTheDocument();
    expect(callsTo("POST", "/api/v1/categories")).toHaveLength(0);
  });
});

describe("ParentPicker (AC-019-26..28)", () => {
  it("loads EP-049, narrows by typed text, selects, and sends parentId", async () => {
    on("GET", "/api/v1/categories/parent-options", () => json({ items: parentOptions }));
    on("POST", "/api/v1/categories", () => json({ ...detail }, 201));
    renderWithProviders(<CategoryForm />);
    await userEvent.click(parentBox());
    // Scoped to the listbox: the native selects on the page also expose "option" roles.
    const list = () => screen.getByRole("listbox", { name: "Chọn danh mục cha" });
    await waitFor(() => expect(within(list()).getAllByRole("option")).toHaveLength(3));
    await userEvent.type(parentBox(), "bet");
    expect(within(list()).getAllByRole("option")).toHaveLength(1);
    await userEvent.click(screen.getByRole("option", { name: "Beta" }));
    expect(parentBox()).toHaveValue("Beta");

    await userEvent.type(nameInput(), "A");
    await userEvent.type(codeInput(), "A");
    await save();
    await waitFor(() => expect(callsTo("POST", "/api/v1/categories")).toHaveLength(1));
    expect(bodyOf(callsTo("POST", "/api/v1/categories")[0]).parentId).toBe("p2");
    // Create mode: nothing is excluded.
    expect(callsTo("GET", "/api/v1/categories/parent-options")[0][0]).not.toContain("excludeId");
  });

  it("clear button sets the root", async () => {
    on("GET", "/api/v1/categories/parent-options", () => json({ items: parentOptions }));
    on("POST", "/api/v1/categories", () => json({ ...detail }, 201));
    renderWithProviders(<CategoryForm />);
    await userEvent.click(parentBox());
    await userEvent.click(await screen.findByRole("option", { name: "Alpha" }));
    await userEvent.click(screen.getByRole("button", { name: "Xóa danh mục cha" }));
    expect(parentBox()).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Xóa danh mục cha" })).toBeNull();

    await userEvent.type(nameInput(), "A");
    await userEvent.type(codeInput(), "A");
    await save();
    await waitFor(() => expect(callsTo("POST", "/api/v1/categories")).toHaveLength(1));
    expect(bodyOf(callsTo("POST", "/api/v1/categories")[0]).parentId).toBeNull();
  });

  it("edit excludes the category itself through excludeId", async () => {
    on("GET", "/api/v1/categories/parent-options", () => json({ items: parentOptions }));
    renderWithProviders(<CategoryForm initialData={detail} />);
    await userEvent.click(parentBox());
    await screen.findByRole("option", { name: "Alpha" });
    expect(callsTo("GET", "/api/v1/categories/parent-options")[0][0]).toContain("excludeId=c1");
  });

  it("shows an inactive current parent with a suffix and keeps it when unchanged", async () => {
    on("PUT", "/api/v1/categories/c1", () => json({ ...detail }));
    renderWithProviders(
      <CategoryForm initialData={{ ...detail, parentId: "px", parentName: "Cha cũ", parentStatus: "inactive" }} />,
    );
    expect(parentBox()).toHaveValue("Cha cũ (ngừng hoạt động)");
    await save();
    await waitFor(() => expect(callsTo("PUT", "/api/v1/categories/c1")).toHaveLength(1));
    expect(bodyOf(callsTo("PUT", "/api/v1/categories/c1")[0]).parentId).toBe("px");
  });

  it("shows a message when the options cannot be loaded", async () => {
    on("GET", "/api/v1/categories/parent-options", () => json({ title: "boom", status: 500, traceId: "t" }, 500));
    renderWithProviders(<CategoryForm />);
    await userEvent.click(parentBox());
    expect(await screen.findByText("Không tải được danh sách.")).toBeInTheDocument();
  });
});

describe("CategoryFileField (AC-019-42..46)", () => {
  const png = (size = 10, name = "a.png") =>
    new File([new Uint8Array(size)], name, { type: "image/png" });
  const uploads = () => callsTo("POST", "/api/v1/category-files");

  async function fillRequired() {
    await userEvent.type(nameInput(), "A");
    await userEvent.type(codeInput(), "A");
  }

  it("uploads with kind and file, sends no Content-Type, and saves the returned id", async () => {
    on("POST", "/api/v1/category-files", () =>
      json({ id: "f-new", kind: "image", contentType: "image/png", sizeBytes: 10 }, 201),
    );
    on("POST", "/api/v1/categories", () => json({ ...detail }, 201));
    renderWithProviders(<CategoryForm />);
    await userEvent.upload(screen.getByLabelText("Tệp Ảnh"), png());
    expect(await screen.findByRole("button", { name: "Xóa Ảnh" })).toBeInTheDocument();
    const [, init] = uploads()[0];
    const form = init.body as FormData;
    expect(form.get("kind")).toBe("image");
    expect((form.get("file") as File).name).toBe("a.png");
    expect(Object.keys((init.headers ?? {}) as Record<string, string>).map((k) => k.toLowerCase())).not.toContain(
      "content-type",
    );

    await fillRequired();
    await save();
    await waitFor(() => expect(callsTo("POST", "/api/v1/categories")).toHaveLength(1));
    const body = bodyOf(callsTo("POST", "/api/v1/categories")[0]);
    expect(body.imageFileId).toBe("f-new");
    expect(body.iconFileId).toBeNull();
  });

  it("uploads an icon with kind=icon", async () => {
    on("POST", "/api/v1/category-files", () =>
      json({ id: "f-icon", kind: "icon", contentType: "image/png", sizeBytes: 10 }, 201),
    );
    renderWithProviders(<CategoryForm />);
    await userEvent.upload(screen.getByLabelText("Tệp Icon"), png());
    await screen.findByRole("button", { name: "Xóa Icon" });
    expect((uploads()[0][1].body as FormData).get("kind")).toBe("icon");
  });

  it("replace sends the new id; remove sends null (AC-019-45)", async () => {
    on("GET", "/api/v1/category-files/f-img", () => new Response(new Blob(["x"]), { status: 200 }));
    on("POST", "/api/v1/category-files", () =>
      json({ id: "f-replaced", kind: "image", contentType: "image/png", sizeBytes: 10 }, 201),
    );
    on("PUT", "/api/v1/categories/c1", () => json({ ...detail }));
    const view = renderWithProviders(<CategoryForm initialData={detail} />);
    await userEvent.upload(screen.getByLabelText("Tệp Ảnh"), png());
    await waitFor(() => expect(uploads()).toHaveLength(1));
    await save();
    await waitFor(() => expect(callsTo("PUT", "/api/v1/categories/c1")).toHaveLength(1));
    expect(bodyOf(callsTo("PUT", "/api/v1/categories/c1")[0]).imageFileId).toBe("f-replaced");
    view.unmount();

    renderWithProviders(<CategoryForm initialData={detail} />);
    await userEvent.click(screen.getByRole("button", { name: "Xóa Ảnh" }));
    await save();
    await waitFor(() => expect(callsTo("PUT", "/api/v1/categories/c1")).toHaveLength(2));
    expect(bodyOf(callsTo("PUT", "/api/v1/categories/c1")[1]).imageFileId).toBeNull();
  });

  it("shows server 400 errors.file and keeps the previous value (AC-019-43)", async () => {
    on("GET", "/api/v1/category-files/f-img", () => new Response(new Blob(["x"]), { status: 200 }));
    on("POST", "/api/v1/category-files", () =>
      json(
        { title: "x", status: 400, traceId: "t", errors: { file: ["Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP."] } },
        400,
      ),
    );
    on("PUT", "/api/v1/categories/c1", () => json({ ...detail }));
    renderWithProviders(<CategoryForm initialData={detail} />);
    await userEvent.upload(screen.getByLabelText("Tệp Ảnh"), png());
    expect(await screen.findByText("Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.")).toBeInTheDocument();
    await save();
    await waitFor(() => expect(callsTo("PUT", "/api/v1/categories/c1")).toHaveLength(1));
    expect(bodyOf(callsTo("PUT", "/api/v1/categories/c1")[0]).imageFileId).toBe("f-img");
  });

  it("maps 413 to 'Tệp quá lớn.'", async () => {
    on("POST", "/api/v1/category-files", () => new Response("", { status: 413 }));
    renderWithProviders(<CategoryForm />);
    await userEvent.upload(screen.getByLabelText("Tệp Ảnh"), png());
    expect(await screen.findByText("Tệp quá lớn.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xóa Ảnh" })).toBeNull();
  });

  it("checks type and size before uploading", async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderWithProviders(<CategoryForm />);
    await user.upload(screen.getByLabelText("Tệp Ảnh"), new File(["x"], "a.gif", { type: "image/gif" }));
    expect(await screen.findByText("Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.")).toBeInTheDocument();
    await user.upload(screen.getByLabelText("Tệp Ảnh"), png(2 * 1024 * 1024 + 1));
    expect(await screen.findByText("Ảnh tối đa 2 MB.")).toBeInTheDocument();
    await user.upload(screen.getByLabelText("Tệp Icon"), png(512 * 1024 + 1));
    expect(await screen.findByText("Icon tối đa 512 KB.")).toBeInTheDocument();
    expect(uploads()).toHaveLength(0);
  });

  it("accepts files exactly at the limits", async () => {
    on("POST", "/api/v1/category-files", () =>
      json({ id: "f-ok", kind: "image", contentType: "image/png", sizeBytes: 1 }, 201),
    );
    renderWithProviders(<CategoryForm />);
    await userEvent.upload(screen.getByLabelText("Tệp Ảnh"), png(2 * 1024 * 1024));
    await waitFor(() => expect(uploads()).toHaveLength(1));
    await userEvent.upload(screen.getByLabelText("Tệp Icon"), png(512 * 1024));
    await waitFor(() => expect(uploads()).toHaveLength(2));
  });

  it("shows a save-time error on the file field", async () => {
    on("POST", "/api/v1/category-files", () =>
      json({ id: "f-x", kind: "image", contentType: "image/png", sizeBytes: 1 }, 201),
    );
    on("POST", "/api/v1/categories", () =>
      json(
        {
          title: "x",
          status: 400,
          traceId: "t",
          errors: { imageFileId: ["Ảnh không hợp lệ hoặc đã hết hạn, vui lòng chọn lại."] },
        },
        400,
      ),
    );
    renderWithProviders(<CategoryForm />);
    await userEvent.upload(screen.getByLabelText("Tệp Ảnh"), png());
    await screen.findByRole("button", { name: "Xóa Ảnh" });
    await fillRequired();
    await save();
    expect(await screen.findByText("Ảnh không hợp lệ hoặc đã hết hạn, vui lòng chọn lại.")).toBeInTheDocument();
  });
});

describe("CategoryEditScreen (AC-019-23)", () => {
  it("shows loading, pre-fills EP-041 values and PUTs the full replacement", async () => {
    on("GET", "/api/v1/categories/c1", () => json(detail));
    on("GET", "/api/v1/category-files/f-img", () => new Response(new Blob(["x"]), { status: 200 }));
    on("PUT", "/api/v1/categories/c1", () => json({ ...detail }));
    renderWithProviders(<CategoryEditScreen />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải");
    expect(await screen.findByRole("heading", { name: "Thông tin" })).toBeInTheDocument();
    expect(nameInput()).toHaveValue("Nước hoa");
    expect(codeInput()).toHaveValue("NH");
    expect(screen.getByLabelText("Trạng thái")).toHaveValue("inactive");
    expect(screen.getByLabelText("Hiển thị trang chủ")).toHaveValue("yes");
    expect(screen.getByLabelText("Thứ tự")).toHaveValue("5");
    expect(screen.getByLabelText("Mô tả", { selector: "textarea" })).toHaveValue("Mô tả ngắn");
    expect(screen.getByLabelText("Tiêu đề trang")).toHaveValue("Tiêu đề");
    const tagList = screen.getByRole("list", { name: /Tag website đã nhập/ });
    expect(within(tagList).getAllByRole("listitem").map((li) => li.textContent?.replace("✕", ""))).toEqual([
      "Sale",
      "New",
    ]);

    await userEvent.clear(nameInput());
    await userEvent.type(nameInput(), "Nước hoa 2");
    await save();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/products/categories"));
    const [call] = callsTo("PUT", "/api/v1/categories/c1");
    expect(bodyOf(call)).toMatchObject({
      name: "Nước hoa 2",
      code: "NH",
      status: "inactive",
      showOnHome: true,
      displayOrder: 5,
      description: "Mô tả ngắn",
      tags: ["Sale", "New"],
      imageFileId: "f-img",
      iconFileId: null,
      // The initial editor content is passed through unchanged until the user edits it.
      contentHtml: "<p>Xin chào</p>",
    });
  });

  it("shows 'Không tìm thấy danh mục' on 404 without a retry button", async () => {
    on("GET", "/api/v1/categories/c1", () => json({ title: "Not Found", status: 404, traceId: "t" }, 404));
    renderWithProviders(<CategoryEditScreen />);
    expect(await screen.findByText("Không tìm thấy danh mục")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull();
  });

  it("shows an error with retry on a server failure, then loads on retry", async () => {
    let attempt = 0;
    on("GET", "/api/v1/categories/c1", () => {
      attempt += 1;
      return attempt === 1 ? json({ title: "boom", status: 500, traceId: "tr-1" }, 500) : json(detail);
    });
    renderWithProviders(<CategoryEditScreen />);
    expect(await screen.findByText("Không tải được thông tin danh mục.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("heading", { name: "Thông tin" })).toBeInTheDocument();
    expect(nameInput()).toHaveValue("Nước hoa");
  });
});
