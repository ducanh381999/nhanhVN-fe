/**
 * Filter drawer SCR-030 inside the invoice list (AC-021-27..36, -38): fields, shared state with the
 * quick filters and the store selector, apply / clear / discard, keyboard, and the EP-057 parameter
 * of every working field. `fetch` is stubbed in this file only (ADR-030 D-7).
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { SalesInvoiceListScreen } from "@/features/sales-documents/SalesInvoiceListScreen";
import { RETAIL_CHANNEL } from "@/features/retail-sales/retail-channel";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";
const CAT_ID = "0193c000-0000-7000-8000-000000000001";
const USER_A = "0193a000-0000-7000-8000-000000000001";
const USER_B = "0193a000-0000-7000-8000-000000000002";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let usersHandler: () => Response;
let fetchMock: ReturnType<typeof vi.fn>;

const calls = (path: string) =>
  fetchMock.mock.calls.map(([u]) => new URL(String(u), "http://x")).filter((u) => u.pathname === path);
const listCalls = () => calls("/api/v1/sales-invoices");
const lastList = () => listCalls().at(-1)!.searchParams;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-26T05:00:00Z"));
  usersHandler = () =>
    json({
      items: [
        { id: USER_A, username: "nghia" },
        { id: USER_B, username: "linh" },
      ],
    });
  fetchMock = vi.fn(async (input: unknown) => {
    const url = new URL(String(input), "http://x");
    switch (url.pathname) {
      case "/api/v1/depots":
        return json({
          items: [
            { id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" },
            { id: CAU_GIAY, code: "CG", name: "Cầu Giấy", type: "store" },
          ],
        });
      case "/api/v1/sales-invoices":
        return json({ items: [], page: 1, pageSize: 50, totalCount: 0, depotId: null });
      case "/api/v1/categories":
        return json({ items: [{ id: CAT_ID, code: "NH", name: "Nước hoa", parentId: null }] });
      case "/api/v1/users":
        return usersHandler();
      case "/api/v1/customer-tags":
        return json({ items: ["VIP", "Sỉ"] });
      default:
        return json({ title: "not found", status: 404 }, 404);
    }
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function StoreProbe() {
  const { depotId } = useDepotFilter();
  return <output data-testid="header-store">{depotId ?? "all"}</output>;
}

async function setup() {
  renderWithProviders(
    <>
      <StoreProbe />
      <SalesInvoiceListScreen config={RETAIL_CHANNEL} />
    </>,
  );
  await screen.findByText("Không tìm thấy hóa đơn");
}

const arrow = () => screen.getByRole("button", { name: "Bộ lọc nâng cao" });

async function openDrawer() {
  await userEvent.click(arrow());
  const dialog = await screen.findByRole("dialog", { name: "Tìm kiếm" });
  // Reference lists and stores are loaded once their controls are enabled.
  await waitFor(() => expect(within(dialog).getByRole("combobox", { name: "Danh mục" })).toBeEnabled());
  await waitFor(() => expect(within(dialog).getByRole("combobox", { name: "Cửa hàng" })).toBeEnabled());
  return dialog;
}

async function pick(dialog: HTMLElement, field: string, option: string) {
  await userEvent.click(within(dialog).getByRole("combobox", { name: field }));
  await userEvent.click(await within(dialog).findByRole("option", { name: option }));
}

describe("fields (AC-021-27..29)", () => {
  it("opens as Tìm kiếm with the 21 fields in order, Lọc and Xóa bộ lọc", async () => {
    await setup();
    const dialog = await openDrawer();
    const names = Array.from(dialog.querySelectorAll("label, legend")).map((n) => n.textContent);
    expect(names).toEqual([
      "ID Hóa đơn",
      "Cửa hàng",
      "Thời gian",
      "Khách hàng",
      "Sản phẩm",
      "Đặc điểm",
      "IMEI",
      "ID đơn hàng",
      "Nhãn",
      "Hạn thanh toán",
      "Danh mục",
      "Danh mục nội bộ",
      "Nhãn khách hàng",
      "Nhân viên thu ngân",
      "Nhân viên bán hàng",
      "Nhân viên kỹ thuật",
      "Mã số thuế công ty",
      "Mã giảm giá",
      "Mô tả",
      "Nguồn khách hàng",
      "Tên công ty",
    ]);
    expect(within(dialog).getByRole("button", { name: "Lọc" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Xóa bộ lọc" })).toBeInTheDocument();
  });

  it("shows nine fields disabled with the hint Chưa hỗ trợ", async () => {
    await setup();
    const dialog = await openDrawer();
    const off = ["Đặc điểm", "IMEI", "ID đơn hàng", "Nhãn", "Hạn thanh toán", "Danh mục nội bộ", "Nhân viên kỹ thuật", "Mã giảm giá", "Nguồn khách hàng"];
    for (const name of off) expect(within(dialog).getByLabelText(name)).toBeDisabled();
    expect(within(dialog).getAllByText("Chưa hỗ trợ")).toHaveLength(9);
  });

  it("starts from the default range and the applied store", async () => {
    await setup();
    const dialog = await openDrawer();
    expect(within(dialog).getByLabelText("Thời gian: từ ngày")).toHaveValue("2026-12-16");
    expect(within(dialog).getByLabelText("Thời gian: đến ngày")).toHaveValue("2026-12-26");
    expect(within(dialog).getByRole("combobox", { name: "Cửa hàng" })).toHaveValue("");
  });
});

describe("apply (AC-021-30..34)", () => {
  it("sends the parameter of every working field and none of the disabled ones", async () => {
    await setup();
    const dialog = await openDrawer();
    const d = within(dialog);
    await userEvent.type(d.getByLabelText("ID Hóa đơn"), "2614");
    await userEvent.selectOptions(d.getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    fireEvent.change(d.getByLabelText("Thời gian: từ ngày"), { target: { value: "2026-12-01" } });
    await userEvent.type(d.getByLabelText("Khách hàng"), "linh");
    await userEvent.type(d.getByLabelText("Sản phẩm"), "valentino");
    await pick(dialog, "Danh mục", "Nước hoa");
    await pick(dialog, "Nhãn khách hàng", "VIP");
    await pick(dialog, "Nhân viên thu ngân", "nghia");
    await pick(dialog, "Nhân viên bán hàng", "linh");
    await userEvent.type(d.getByLabelText("Mã số thuế công ty"), "0312345678");
    await userEvent.type(d.getByLabelText("Mô tả"), "LATTAFA");
    await userEvent.type(d.getByLabelText("Tên công ty"), "Công ty A");
    await userEvent.click(d.getByRole("button", { name: "Lọc" }));

    await waitFor(() => expect(lastList().get("number")).toBe("2614"));
    const q = lastList();
    expect(Object.fromEntries(q)).toEqual({
      channel: "retail",
      page: "1",
      pageSize: "50",
      depotId: CAU_GIAY,
      from: "2026-12-01",
      to: "2026-12-26",
      number: "2614",
      customer: "linh",
      product: "valentino",
      categoryId: CAT_ID,
      customerTag: "VIP",
      createdByUserId: USER_A,
      salespersonUserId: USER_B,
      taxCode: "0312345678",
      note: "LATTAFA",
      companyName: "Công ty A",
    });
  });

  it("closes, shows the same values in the quick filters, and the store in the header", async () => {
    await setup();
    const dialog = await openDrawer();
    const d = within(dialog);
    await userEvent.type(d.getByLabelText("ID Hóa đơn"), "2614");
    await userEvent.type(d.getByLabelText("Khách hàng"), "linh");
    await userEvent.type(d.getByLabelText("Sản phẩm"), "valentino");
    await userEvent.selectOptions(d.getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    fireEvent.change(d.getByLabelText("Thời gian: từ ngày"), { target: { value: "2026-12-01" } });
    await userEvent.click(d.getByRole("button", { name: "Lọc" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByLabelText("ID Hóa đơn")).toHaveValue("2614");
    expect(screen.getByLabelText("Khách hàng")).toHaveValue("linh");
    expect(screen.getByLabelText("Sản phẩm")).toHaveValue("valentino");
    expect(screen.getByLabelText("Thời gian: từ ngày")).toHaveValue("2026-12-01");
    expect(screen.getByRole("combobox", { name: "Cửa hàng" })).toHaveValue(CAU_GIAY);
    expect(screen.getByTestId("header-store")).toHaveTextContent(CAU_GIAY);
    expect(lastList().get("page")).toBe("1");
    expect(document.activeElement).toBe(arrow());
  });

  it("shows the last applied values when reopened", async () => {
    await setup();
    let dialog = await openDrawer();
    await userEvent.type(within(dialog).getByLabelText("Mô tả"), "LATTAFA");
    await pick(dialog, "Danh mục", "Nước hoa");
    await userEvent.click(within(dialog).getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    dialog = await openDrawer();
    expect(within(dialog).getByLabelText("Mô tả")).toHaveValue("LATTAFA");
    expect(within(dialog).getByRole("combobox", { name: "Danh mục" })).toHaveValue("Nước hoa");
  });

  it("keeps the drawer open and sends nothing while the ID or the range is invalid", async () => {
    await setup();
    const dialog = await openDrawer();
    const d = within(dialog);
    const before = listCalls().length;
    await userEvent.type(d.getByLabelText("ID Hóa đơn"), "26a");
    fireEvent.change(d.getByLabelText("Thời gian: từ ngày"), { target: { value: "2026-12-30" } });
    await userEvent.click(d.getByRole("button", { name: "Lọc" }));
    expect(d.getAllByRole("alert").map((a) => a.textContent)).toEqual(
      expect.arrayContaining(["ID chỉ gồm chữ số, từ 1 trở lên.", "Ngày bắt đầu không được sau ngày kết thúc."]),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(listCalls()).toHaveLength(before);
  });
});

describe("clear (AC-021-35)", () => {
  it("resets every field, the quick filters, the store and the range, and reloads page 1", async () => {
    await setup();
    let dialog = await openDrawer();
    await userEvent.type(within(dialog).getByLabelText("ID Hóa đơn"), "2614");
    await userEvent.selectOptions(within(dialog).getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    fireEvent.change(within(dialog).getByLabelText("Thời gian: từ ngày"), { target: { value: "2026-12-01" } });
    await pick(dialog, "Nhân viên bán hàng", "linh");
    await userEvent.click(within(dialog).getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(lastList().get("salespersonUserId")).toBe(USER_B));

    dialog = await openDrawer();
    const before = listCalls().length;
    await userEvent.click(within(dialog).getByRole("button", { name: "Xóa bộ lọc" }));
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(before));
    const q = lastList();
    expect(Object.fromEntries(q)).toEqual({
      channel: "retail",
      page: "1",
      pageSize: "50",
      from: "2026-12-16",
      to: "2026-12-26",
    });
    expect(within(dialog).getByLabelText("ID Hóa đơn")).toHaveValue("");
    expect(within(dialog).getByRole("combobox", { name: "Nhân viên bán hàng" })).toHaveValue("");
    expect(within(dialog).getByRole("combobox", { name: "Cửa hàng" })).toHaveValue("");
    expect(within(dialog).getByLabelText("Thời gian: từ ngày")).toHaveValue("2026-12-16");
    expect(screen.getByTestId("header-store")).toHaveTextContent("all");
    // The drawer stays open and the quick filters (behind it) show the defaults.
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Đóng bộ lọc" }));
    expect(screen.getByLabelText("ID Hóa đơn")).toHaveValue("");
  });
});

describe("discard and keyboard (AC-021-36, -38)", () => {
  it("drops typed values on the close icon and shows the applied ones on reopen", async () => {
    await setup();
    let dialog = await openDrawer();
    const before = listCalls().length;
    await userEvent.type(within(dialog).getByLabelText("Mô tả"), "xyz");
    await userEvent.click(within(dialog).getByRole("button", { name: "Đóng bộ lọc" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(listCalls()).toHaveLength(before);
    dialog = await openDrawer();
    expect(within(dialog).getByLabelText("Mô tả")).toHaveValue("");
  });

  it("drops typed values on Escape and returns focus to the arrow", async () => {
    await setup();
    const dialog = await openDrawer();
    const before = listCalls().length;
    await userEvent.type(within(dialog).getByLabelText("Mô tả"), "xyz");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(listCalls()).toHaveLength(before);
    await waitFor(() => expect(document.activeElement).toBe(arrow()));
    const again = await openDrawer();
    expect(within(again).getByLabelText("Mô tả")).toHaveValue("");
  });

  it("keeps Tab and Shift+Tab inside the drawer", async () => {
    await setup();
    const dialog = await openDrawer();
    const close = within(dialog).getByRole("button", { name: "Đóng bộ lọc" });
    const clear = within(dialog).getByRole("button", { name: "Xóa bộ lọc" });
    clear.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(close);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(clear);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });
});

describe("a failed reference list", () => {
  it("disables only that control and shows the error", async () => {
    usersHandler = () => json({ title: "Server error", status: 500, traceId: "t" }, 500);
    await setup();
    const dialog = await openDrawer();
    await waitFor(() => expect(within(dialog).getByRole("combobox", { name: "Nhân viên thu ngân" })).toBeDisabled());
    expect(within(dialog).getByRole("combobox", { name: "Nhân viên bán hàng" })).toBeDisabled();
    expect(within(dialog).getAllByText("Không tải được danh sách.")).toHaveLength(2);
    expect(within(dialog).getByRole("combobox", { name: "Danh mục" })).toBeEnabled();
    expect(within(dialog).getByLabelText("Mô tả")).toBeEnabled();
    await userEvent.type(within(dialog).getByLabelText("Mô tả"), "ok");
    await userEvent.click(within(dialog).getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(lastList().get("note")).toBe("ok"));
    expect(lastList().has("createdByUserId")).toBe(false);
  });
});
