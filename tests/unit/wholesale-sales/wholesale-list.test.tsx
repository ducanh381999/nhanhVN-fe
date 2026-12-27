/**
 * Wholesale list SCR-032 (T-341, REQ-022 W1): the setting and the thin page. `fetch` is stubbed here only.
 * AC-022-1, -2, -11, -19, -24 (the create and row parts are replaced by AC-022-84 since T-351), -27, -28, -29, -30.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import WholesaleInvoicesPage from "@/app/(protected)/sales/stores/wholesale/page";
import { WHOLESALE_CHANNEL } from "@/features/wholesale-sales/wholesale-channel";
import { RETAIL_CHANNEL } from "@/features/retail-sales/retail-channel";
import { dropKeptListState } from "@/features/sales-documents/list-state-memory";
import { NAV_ITEMS } from "@/components/layout/nav-config";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const USER = { id: "0193a000-0000-7000-8000-000000000001", username: "nghia", role: "admin" };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let listHandler: (url: URL) => Response;
let fetchMock: ReturnType<typeof vi.fn>;
const lastList = () =>
  fetchMock.mock.calls
    .map(([u]) => new URL(String(u), "http://x"))
    .filter((u) => u.pathname === "/api/v1/sales-invoices")
    .at(-1)!.searchParams;

beforeEach(() => {
  listHandler = () => json({ items: [], page: 1, pageSize: 50, totalCount: 0, depotId: null });
  fetchMock = vi.fn(async (input: unknown) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") {
      return json({ items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
    }
    if (url.pathname === "/api/v1/users/me") return json(USER);
    if (url.pathname === "/api/v1/sales-invoices") return listHandler(url);
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  dropKeptListState(WHOLESALE_CHANNEL.channel);
  vi.unstubAllGlobals();
});

describe("wholesale setting (ADR-033 D-1, §25.6)", () => {
  it("states channel, route and customer type", () => {
    expect(WHOLESALE_CHANNEL.channel).toBe("wholesale");
    expect(WHOLESALE_CHANNEL.routeBase).toBe("/sales/stores/wholesale");
    expect(WHOLESALE_CHANNEL.customerType).toBe("wholesale");
  });

  it("has the W2 switches: create and row cancel on (AC-022-84), banner, kept state, no product quick filter", () => {
    expect(WHOLESALE_CHANNEL.createEnabled).toBe(true);
    expect(WHOLESALE_CHANNEL.rowCancelEnabled).toBe(true);
    expect(WHOLESALE_CHANNEL.createMenu).toBe(true);
    expect(WHOLESALE_CHANNEL.emptyResult).toBe("banner");
    expect(WHOLESALE_CHANNEL.keepListState).toBe(true);
    expect(WHOLESALE_CHANNEL.showProductQuickFilter).toBe(false);
    expect(WHOLESALE_CHANNEL.labels.emptyTitle).toBe("Không tìm thấy dữ liệu");
  });

  it("has three tabs, the last two with their characteristic", () => {
    expect(WHOLESALE_CHANNEL.tabs?.map((t) => [t.label, t.characteristic])).toEqual([
      ["Hóa đơn bán sỉ", undefined],
      ["Có chiết khấu", "discount"],
      ["Có công nợ", "debt"],
    ]);
    expect(WHOLESALE_CHANNEL.characteristicOptions).toEqual({ discount: "Có chiết khấu", debt: "Còn công nợ" });
  });

  it("uses the columns and the drawer fields of retail (BR-098)", () => {
    expect(WHOLESALE_CHANNEL.listColumns).toEqual(RETAIL_CHANNEL.listColumns);
    expect(WHOLESALE_CHANNEL.filterFields).toBe(RETAIL_CHANNEL.filterFields);
  });

  it("leaves retail unchanged", () => {
    expect(RETAIL_CHANNEL.channel).toBe("retail");
    expect(RETAIL_CHANNEL.tabs).toBeUndefined();
    expect(RETAIL_CHANNEL.createEnabled).toBeUndefined();
  });

  it("is reached from the existing menu item", () => {
    expect(JSON.stringify(NAV_ITEMS)).toContain(`{"label":"Bán sỉ","href":"${WHOLESALE_CHANNEL.routeBase}"}`);
  });
});

describe("wholesale page", () => {
  it("opens on the first tab, asks for channel wholesale and no characteristic (AC-022-1, -2)", async () => {
    renderWithProviders(<WholesaleInvoicesPage />);
    // The kept-state gate shows a skeleton first; wait for the list before reading the page.
    await screen.findByRole("status");
    expect(screen.getByRole("heading", { name: "Bán sỉ" })).toBeInTheDocument();
    await waitFor(() => expect(lastList().get("channel")).toBe("wholesale"));
    expect(lastList().has("characteristic")).toBe(false);
    expect(screen.getByRole("tab", { name: "Hóa đơn bán sỉ" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Có chiết khấu" })).toBeEnabled();
    expect(screen.getByRole("tab", { name: "Có công nợ" })).toBeEnabled();
  });

  it("shows the banner, Thêm mới as a link to the create screen, and the chevron and Thao tác disabled (AC-022-24, -27, -84)", async () => {
    renderWithProviders(<WholesaleInvoicesPage />);
    expect(await screen.findByRole("status")).toHaveTextContent("Không tìm thấy dữ liệu");
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Thêm mới" })).toHaveAttribute("href", "/sales/stores/wholesale/new");
    const chevron = screen.getByRole("button", { name: "Thêm mới (Chưa hỗ trợ)" });
    expect(chevron).toBeDisabled();
    expect(chevron).toHaveAttribute("title", "Chưa hỗ trợ");
    const actions = screen.getByRole("button", { name: "Thao tác" });
    expect(actions).toBeDisabled();
    expect(actions).toHaveAttribute("title", "Chưa hỗ trợ");
    expect(screen.queryByLabelText("Sản phẩm")).toBeNull();
  });

  it("sends characteristic discount, then debt, and keeps the ID filter across tabs (AC-022-11, -19)", async () => {
    renderWithProviders(<WholesaleInvoicesPage />);
    await screen.findByRole("status");
    await userEvent.type(screen.getByLabelText("ID Hóa đơn"), "2614");
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(lastList().get("number")).toBe("2614"));
    await userEvent.click(screen.getByRole("tab", { name: "Có chiết khấu" }));
    await waitFor(() => expect(lastList().get("characteristic")).toBe("discount"));
    expect(lastList().get("channel")).toBe("wholesale");
    expect(lastList().get("number")).toBe("2614");
    expect(screen.getByLabelText("Đặc điểm")).toHaveValue("discount");
    await userEvent.click(screen.getByRole("tab", { name: "Có công nợ" }));
    await waitFor(() => expect(lastList().get("characteristic")).toBe("debt"));
    expect(screen.getByLabelText("Đặc điểm")).toHaveDisplayValue("Còn công nợ");
  });

  it("shows the error with a retry (AC-022-30)", async () => {
    listHandler = () => json({ type: "", title: "Server error", status: 500, traceId: "00-t-00" }, 500);
    renderWithProviders(<WholesaleInvoicesPage />);
    await screen.findByText("Không tải được danh sách hóa đơn.");
    listHandler = () => json({ items: [], page: 1, pageSize: 50, totalCount: 0, depotId: null });
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Không tìm thấy dữ liệu");
  });
});
