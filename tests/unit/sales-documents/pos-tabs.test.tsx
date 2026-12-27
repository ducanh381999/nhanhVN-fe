/**
 * Invoice tabs of SCR-031 (T-313, BR-091): "+", close with a question, the limit of 10, tabs that keep
 * their own content, a save that resets only its tab, two tabs competing for the last unit, hotkeys and
 * the leave guard on the right tab (AC-021-106..-110, -113). `fetch` is stubbed here only (ADR-030 D-7).
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { PosScreen } from "@/features/sales-documents/PosScreen";
import { RETAIL_POS_CHANNEL } from "@/features/retail-sales/retail-channel";
import type { SalesProduct } from "@/features/sales-documents/pos-api";
import {
  hasTabContent,
  initialInvoice,
  initialTabsState,
  MAX_INVOICE_TABS,
  posTabsReducer,
  type PosTabsState,
} from "@/features/sales-documents/pos-state";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const WATCH = "0193d000-0000-7000-8000-000000000011";
const ME = "0193a000-0000-7000-8000-000000000001";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const product = (): SalesProduct => ({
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
  qtyAvailable: stock,
});

const saved = (number: number) => ({
  id: "0194a0c0-0000-7000-8000-000000002609",
  number,
  channel: "retail",
  status: "completed",
  depotId: TAY_SON,
  depotName: "Tây Sơn",
  createdAt: "2026-12-26T03:00:00.000Z",
  createdBy: { id: ME, username: "nghia" },
  salesperson: { id: ME, username: "nghia" },
  customer: null,
  labels: [],
  stockIssued: true,
  goodsAmount: 750000,
  lineDiscountTotal: 0,
  invoiceDiscountAmount: 0,
  discountTotal: 0,
  discountPercent: null,
  totalAmount: 750000,
  paymentMethod: "cash",
  paidAmount: 750000,
  note: null,
  cancelledAt: null,
  lines: [],
});

let stock = 1;
let post: (body: { requestId: string }) => Response;
let posts: { requestId: string }[];

beforeEach(() => {
  stock = 1;
  posts = [];
  post = () => json(saved(2610), 201);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = new URL(String(input), "http://x");
      if (url.pathname === "/api/v1/depots") {
        return json({ items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
      }
      if (url.pathname === "/api/v1/users/me") return json({ id: ME, username: "nghia", role: "admin" });
      if (url.pathname === "/api/v1/users") return json({ items: [{ id: ME, username: "nghia" }] });
      if (url.pathname === "/api/v1/sales/products") return json({ depotId: TAY_SON, items: [product()] });
      if (url.pathname === "/api/v1/sales/stock-availability") {
        return json({
          depotId: TAY_SON,
          items: url.searchParams
            .getAll("productId")
            .map((productId) => ({ productId, stockTracked: true, qtyAvailable: stock })),
        });
      }
      if (url.pathname === "/api/v1/sales-invoices" && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { requestId: string };
        posts.push(body);
        return post(body);
      }
      return json({ title: "not found", status: 404 }, 404);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const tabButton = (n: number) => screen.getByRole("tab", { name: `Hóa đơn ${n}` });
const panel = (n: number) => within(screen.getByRole("tabpanel", { name: `Hóa đơn ${n}` }));
const add = () => userEvent.click(screen.getByRole("button", { name: "Thêm hóa đơn" }));
// The "x" is aria-hidden (pointer only): it has no accessible name for role queries, so it is found by its label attribute.
const close = (n: number) => {
  const x = document.querySelector<HTMLButtonElement>(`button[aria-label="Đóng Hóa đơn ${n}"]`);
  if (!x) throw new Error(`no close button for Hóa đơn ${n}`);
  return userEvent.click(x);
};
const closeByKey = async (n: number) => {
  tabButton(n).focus();
  await userEvent.keyboard("{Delete}");
};

async function open() {
  renderWithProviders(<PosScreen config={RETAIL_POS_CHANNEL} />);
  await screen.findByRole("option", { name: "Tây Sơn" });
  await userEvent.selectOptions(panel(1).getByLabelText("Cửa hàng bán"), "Tây Sơn");
}

/** Adds the watch to the invoice shown in tab `n` and waits for its Số tồn. */
async function addWatch(n: number) {
  const p = panel(n);
  await userEvent.type(p.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }), "val");
  await userEvent.click(await within(document.body).findByRole("option", { name: /Valentino/ }));
  await waitFor(() => expect(within(p.getByText("SP00011").closest("tr")!).getAllByRole("cell")[5]).toHaveTextContent(String(stock)));
}

const saveBtn = (n: number) => panel(n).getByRole("button", { name: "Lưu (F9)" });

describe("opening and switching tabs (AC-021-106)", () => {
  it("'+' opens an empty Hóa đơn 2 and each tab keeps its own lines", async () => {
    stock = 10;
    await open();
    await addWatch(1);
    await add();
    expect(tabButton(2)).toHaveAttribute("aria-selected", "true");
    expect(tabButton(1)).toHaveAttribute("aria-selected", "false");
    expect(panel(2).getByText("Chưa có sản phẩm")).toBeInTheDocument();
    await addWatch(2);
    await userEvent.click(tabButton(1));
    expect(panel(1).getByText("SP00011")).toBeInTheDocument();
    expect(within(panel(1).getByText("SP00011").closest("tr")!).getAllByRole("cell")[4]).toHaveTextContent("1");
    // A note typed in tab 1 is not in tab 2.
    await userEvent.type(panel(1).getByLabelText("Ghi chú"), "của một");
    await userEvent.click(tabButton(2));
    expect(panel(2).getByLabelText("Ghi chú")).toHaveValue("");
    await userEvent.click(tabButton(1));
    expect(panel(1).getByLabelText("Ghi chú")).toHaveValue("của một");
  });
});

describe("keyboard use of the tabs (F-229, WAI-ARIA tabs)", () => {
  it("only the active tab is a Tab stop; arrows, Home and End move focus and selection", async () => {
    await open();
    await add();
    await add();
    expect(tabButton(3)).toHaveAttribute("aria-selected", "true");
    expect(tabButton(3)).toHaveAttribute("tabindex", "0");
    expect(tabButton(1)).toHaveAttribute("tabindex", "-1");

    tabButton(3).focus();
    await userEvent.keyboard("{ArrowRight}"); // wraps to the first
    expect(tabButton(1)).toHaveFocus();
    expect(tabButton(1)).toHaveAttribute("aria-selected", "true");
    expect(tabButton(1)).toHaveAttribute("tabindex", "0");

    await userEvent.keyboard("{ArrowRight}");
    expect(tabButton(2)).toHaveFocus();
    expect(tabButton(2)).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}"); // 1, then wraps to the last
    expect(tabButton(3)).toHaveFocus();
    expect(tabButton(3)).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{Home}");
    expect(tabButton(1)).toHaveFocus();
    expect(tabButton(1)).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{End}");
    expect(tabButton(3)).toHaveFocus();
    expect(tabButton(3)).toHaveAttribute("aria-selected", "true");
  });

  it("the tablist owns only tabs: the add button and the alert are outside it (axe aria-required-children)", async () => {
    await open();
    for (let i = 0; i < MAX_INVOICE_TABS; i++) await add(); // the last press hits the limit and shows the alert
    const tablist = screen.getByRole("tablist", { name: "Bán lẻ" });
    // Strict: everything exposed inside the tablist is a tab; the "x" buttons are aria-hidden, not Tab stops.
    const exposed = Array.from(tablist.querySelectorAll("button, [role]")).filter(
      (el) => el.getAttribute("role") !== "presentation" && el.closest('[aria-hidden="true"]') === null,
    );
    expect(exposed).toHaveLength(MAX_INVOICE_TABS);
    for (const el of exposed) expect(el).toHaveAttribute("role", "tab");
    for (const x of Array.from(tablist.querySelectorAll("[data-close-tab]"))) {
      expect(x).toHaveAttribute("aria-hidden", "true");
      expect(x).toHaveAttribute("tabindex", "-1");
    }
    for (const t of Array.from(tablist.querySelectorAll('[role="tab"]'))) {
      expect(t).toHaveAttribute("aria-keyshortcuts", "Delete");
    }
    const addButton = screen.getByRole("button", { name: "Thêm hóa đơn" });
    expect(tablist).not.toContainElement(addButton);
    expect(tablist).not.toContainElement(screen.getByRole("alert"));
  }, 30000);

  it("a mouse click still selects a tab", async () => {
    await open();
    await add();
    await userEvent.click(tabButton(1));
    expect(tabButton(1)).toHaveAttribute("aria-selected", "true");
  });
});

describe("closing a tab (AC-021-107)", () => {
  it("an empty tab closes without a question", async () => {
    await open();
    await add();
    await close(2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Hóa đơn 2" })).not.toBeInTheDocument();
    expect(tabButton(1)).toHaveAttribute("aria-selected", "true");
  });

  it("Delete on the focused tab closes it like the x: empty at once, with content after the question", async () => {
    stock = 10;
    await open();
    await addWatch(1);
    await add();
    await closeByKey(2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Hóa đơn 2" })).not.toBeInTheDocument();
    await closeByKey(1);
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    expect(tabButton(1)).toBeInTheDocument();
    await closeByKey(1);
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Đóng hóa đơn" }));
    expect(screen.getAllByRole("tab", { name: /^Hóa đơn/ })).toHaveLength(1);
    expect(panel(1).getByText("Chưa có sản phẩm")).toBeInTheDocument();
  });

  it("a tab with content asks first: cancel keeps it, confirm closes it", async () => {
    stock = 10;
    await open();
    await addWatch(1);
    await add();
    await close(1);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Hóa đơn 1 có nội dung chưa lưu, đóng sẽ bị bỏ.")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(tabButton(1)).toBeInTheDocument();

    await close(1);
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Đóng hóa đơn" }));
    expect(screen.queryByRole("tab", { name: "Hóa đơn 1" })).not.toBeInTheDocument();
    expect(tabButton(2)).toHaveAttribute("aria-selected", "true");
  });

  it("the last tab is replaced by a new empty one", async () => {
    stock = 10;
    await open();
    await addWatch(1);
    await close(1);
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Đóng hóa đơn" }));
    expect(screen.getAllByRole("tab", { name: /^Hóa đơn/ })).toHaveLength(1);
    expect(tabButton(1)).toHaveAttribute("aria-selected", "true");
    expect(panel(1).getByText("Chưa có sản phẩm")).toBeInTheDocument();
  });
});

describe("the limit (AC-021-108)", () => {
  it("the 11th tab is refused with a message", async () => {
    await open();
    for (let i = 0; i < MAX_INVOICE_TABS - 1; i++) await add();
    expect(screen.getAllByRole("tab", { name: /^Hóa đơn/ })).toHaveLength(10);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await add();
    expect(screen.getAllByRole("tab", { name: /^Hóa đơn/ })).toHaveLength(10);
    expect(screen.getByText("Tối đa 10 hóa đơn cùng lúc.")).toBeInTheDocument();
  }, 30000); // ten panels are mounted
});

describe("saving one tab (AC-021-109, -110)", () => {
  async function twoTabsWithTheLastUnit() {
    await open();
    await addWatch(1);
    await userEvent.click(panel(1).getByRole("button", { name: "Điền đủ Tổng thanh toán" }));
    await add();
    await addWatch(2);
    await userEvent.click(panel(2).getByRole("button", { name: "Điền đủ Tổng thanh toán" }));
  }

  it("a save resets only its tab and each tab sends its own requestId", async () => {
    await twoTabsWithTheLastUnit();
    await userEvent.click(tabButton(1));
    await userEvent.click(saveBtn(1));
    expect(await panel(1).findByText("Đã lưu hóa đơn số 2610.")).toBeInTheDocument();
    expect(panel(1).getByText("Chưa có sản phẩm")).toBeInTheDocument();
    await userEvent.click(tabButton(2));
    expect(panel(2).getByText("SP00011")).toBeInTheDocument();
    expect(panel(2).queryByText("Đã lưu hóa đơn số 2610.")).not.toBeInTheDocument();

    await waitFor(() => expect(saveBtn(2)).toBeEnabled());
    await userEvent.click(saveBtn(2));
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[1].requestId).not.toBe(posts[0].requestId);
  });

  it("two tabs selling the last unit: the second save is refused with the stock message and keeps its content", async () => {
    // The server answers like EP-058 does when the first sale took the unit (stock reads stay stale).
    post = () => {
      if (posts.length === 1) return json(saved(2610), 201);
      return json(
        {
          type: "x",
          title: "problem",
          status: 422,
          traceId: "t",
          code: "stockInsufficient",
          detail: "Không đủ tồn kho: Valentino Uomo Born in Roma.",
          stockErrors: [{ productId: WATCH, productName: "Valentino Uomo Born in Roma", requested: 1, available: 0 }],
        },
        422,
      );
    };
    await twoTabsWithTheLastUnit();
    await userEvent.click(tabButton(1));
    await userEvent.click(saveBtn(1));
    expect(await panel(1).findByText("Đã lưu hóa đơn số 2610.")).toBeInTheDocument();

    await userEvent.click(tabButton(2));
    await waitFor(() => expect(saveBtn(2)).toBeEnabled());
    await userEvent.click(saveBtn(2));
    expect(await panel(2).findByText("Không đủ tồn kho: Valentino Uomo Born in Roma.")).toBeInTheDocument();
    expect(panel(2).getByText("SP00011")).toBeInTheDocument();
    expect(posts).toHaveLength(2);
  });

  it("when the Số tồn is read again after the first sale, the second tab cannot be saved", async () => {
    await twoTabsWithTheLastUnit();
    await userEvent.click(tabButton(1));
    await userEvent.click(saveBtn(1));
    expect(await panel(1).findByText("Đã lưu hóa đơn số 2610.")).toBeInTheDocument();
    stock = 0;
    await userEvent.click(tabButton(2));
    await waitFor(() => expect(saveBtn(2)).toBeDisabled());
    expect(panel(2).getByText("Vượt tồn kho", { selector: "p" })).toBeInTheDocument();
    expect(posts).toHaveLength(1);
  });
});

describe("hotkeys and the leave guard act on the right tab", () => {
  it("F9 saves the active tab only", async () => {
    await open();
    await addWatch(1);
    await userEvent.click(panel(1).getByRole("button", { name: "Điền đủ Tổng thanh toán" }));
    await add();
    fireEvent.keyDown(window, { key: "F9" });
    expect(await panel(2).findByText("Hóa đơn chưa có sản phẩm")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it("closing the browser asks while any tab has lines, even when the active tab is empty", async () => {
    await open();
    const ask = () => {
      const e = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(ask()).toBe(false);
    await addWatch(1);
    await add();
    expect(ask()).toBe(true);
  });
});

describe("tab state (pos-state)", () => {
  const withTabs = (n: number): PosTabsState => {
    let s = initialTabsState();
    for (let i = 1; i < n; i++) s = posTabsReducer(s, { type: "addTab" });
    return s;
  };

  it("numbers tabs with the lowest free number and activates the new one", () => {
    let s = withTabs(3);
    expect(s.tabs.map((t) => t.number)).toEqual([1, 2, 3]);
    s = posTabsReducer(s, { type: "closeTab", key: s.tabs[1].key });
    s = posTabsReducer(s, { type: "addTab" });
    expect(s.tabs.map((t) => t.number)).toEqual([1, 3, 2]);
    expect(s.activeKey).toBe(s.tabs[2].key);
  });

  it("adds nothing past the limit and ignores an unknown key", () => {
    const full = withTabs(MAX_INVOICE_TABS);
    expect(posTabsReducer(full, { type: "addTab" })).toBe(full);
    expect(posTabsReducer(full, { type: "selectTab", key: 999 })).toBe(full);
    expect(posTabsReducer(full, { type: "closeTab", key: 999 })).toBe(full);
  });

  it("closing the active tab activates its left neighbour; the last tab becomes a new empty one", () => {
    let s = withTabs(3);
    s = posTabsReducer(s, { type: "closeTab", key: s.activeKey });
    expect(s.activeKey).toBe(s.tabs[1].key);
    s = posTabsReducer(s, { type: "closeTab", key: s.tabs[0].key });
    s = posTabsReducer(s, { type: "closeTab", key: s.tabs[0].key });
    expect(s.tabs).toHaveLength(1);
    expect(s.tabs[0].number).toBe(1);
    expect(s.tabs[0].invoice).toBe(initialInvoice);
    expect(s.activeKey).toBe(s.tabs[0].key);
  });

  it("an invoice action changes only its tab", () => {
    let s = withTabs(2);
    s = posTabsReducer(s, { type: "invoice", key: s.tabs[0].key, action: { type: "setNote", note: "a" } });
    expect(s.tabs[0].invoice.note).toBe("a");
    expect(s.tabs[1].invoice.note).toBe("");
    expect(hasTabContent(s.tabs[0].invoice)).toBe(true);
    expect(hasTabContent(s.tabs[1].invoice)).toBe(false);
  });
});
