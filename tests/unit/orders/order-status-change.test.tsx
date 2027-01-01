/**
 * The status change of the order list: menu, confirmation and answers of EP-067 on SCR-034 in jsdom
 * (REQ-023 phase O2, technical-design §27.5; orders contract v2). EP-067 and the lists are answered by a
 * typed fetch stub.
 * AC-023-14, 77 (status menu by keyboard), 81, 82, 95, 97, 98, 102, 104, 105.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { OrderListScreen } from "@/features/orders/OrderListScreen";
import type {
  OrderListItem,
  OrderNextStatus,
  OrderStatusChangeRequest,
  OrderStatusChangeResult,
  OrderStockEffect,
} from "@/features/orders/types";
import { CAU_GIAY, NO_COUNTS, TAY_SON, json, makeOrder, pageOf, stubApi, type ApiStub } from "./order-test-support";

let api: ApiStub;
/** Every EP-067 request, in order. */
let changes: { path: string; body: OrderStatusChangeRequest }[];
/** The answer to EP-067; a test replaces it. */
let answer: () => Response | Promise<Response>;

const ID = 2614;
const CHANGE_PATH = /^\/api\/v1\/orders\/[^/]+\/status-changes$/;

const changed = () => {
  const body: OrderStatusChangeResult = {
    id: makeOrder(ID).id,
    number: ID,
    status: 63,
    statusName: "Khách hủy",
    statusGroup: "cancelled",
    depotId: TAY_SON,
    depotName: "Tây Sơn",
    stockIssued: false,
    statusChangedAt: "2026-12-31T03:00:00.000Z",
  };
  return json(body);
};
const refusal = (status: number, code?: string, extra: Record<string, unknown> = {}) =>
  json({ type: "", title: "Refused", status, traceId: "00-trace-67", code, ...extra }, status);

beforeEach(() => {
  api = stubApi();
  changes = [];
  answer = changed;
  const others = api.fetchMock.getMockImplementation() as (input: unknown, init?: RequestInit) => Promise<Response>;
  api.fetchMock.mockImplementation(async (input: unknown, init?: RequestInit) => {
    const path = new URL(String(input), "http://x").pathname;
    if (init?.method === "POST" && CHANGE_PATH.test(path)) {
      changes.push({ path, body: JSON.parse(String(init.body)) as OrderStatusChangeRequest });
      return answer();
    }
    return others(input, init);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const next = (status: number, statusName: string, stockEffect: OrderStockEffect): OrderNextStatus => ({
  status,
  statusName,
  stockEffect,
});

/** An order at 56 "Đã xác nhận" in Tây Sơn; `extra` overrides any field. */
const confirmed = (nextStatuses: OrderNextStatus[], extra: Partial<OrderListItem> = {}) =>
  makeOrder(ID, {
    status: 56,
    statusName: "Đã xác nhận",
    statusGroup: "processing",
    stockIssued: false,
    nextStatuses,
    ...extra,
  });

const PACK = next(42, "Đang đóng gói", "none");
const OTHER_STORE = next(73, "Đổi kho hàng", "transfer");

function list(order: OrderListItem) {
  api.list = () => pageOf([order], 1);
}

async function renderScreen() {
  renderWithProviders(<OrderListScreen />);
  await screen.findByText(`Sản phẩm ${ID}`);
}

const chevron = (number = ID) => screen.getByRole("button", { name: `Đổi trạng thái đơn hàng ${number}` });
const dialog = () => screen.getByRole("dialog", { name: "Đổi trạng thái đơn hàng" });
const noDialog = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
const confirmButton = () => within(dialog()).getByRole("button", { name: /Xác nhận/ });
const press = (name: string) => userEvent.click(within(dialog()).getByRole("button", { name }));

async function choose(name: string, number = ID) {
  await userEvent.click(chevron(number));
  await userEvent.click(screen.getByRole("menuitem", { name }));
  return screen.findByRole("dialog", { name: "Đổi trạng thái đơn hàng" });
}

/** Renders one order at 56, opens the dialog of `target`. */
async function openFor(target: OrderNextStatus, extra: Partial<OrderListItem> = {}) {
  list(confirmed([target], extra));
  await renderScreen();
  return choose(target.statusName);
}

describe("the confirmation (AC-023-81)", () => {
  it.each<[OrderStockEffect, string]>([
    ["hold", " Hệ thống sẽ giữ tồn cho đơn hàng tại Tây Sơn."],
    ["release", " Hệ thống sẽ trả tồn: số hàng của đơn được tính lại vào Có thể bán."],
    ["transfer", " Phần giữ tồn chuyển sang cửa hàng được chọn. Hệ thống không chuyển hàng giữa các cửa hàng."],
    ["ship", " Số hàng của đơn chuyển từ Tạm giữ sang Đang giao hàng."],
    ["issue", " Hệ thống sẽ xuất kho: Tồn tại Tây Sơn giảm theo số lượng của đơn."],
    ["restore", " Hệ thống sẽ hoàn kho: hàng được trả lại Tây Sơn."],
    ["none", ""],
  ])("names the order and the new status, with the sentence of the effect %s", async (effect, sentence) => {
    const box = await openFor(next(42, "Đang đóng gói", effect));
    expect(box).toHaveAccessibleDescription(`Chuyển đơn hàng 2614 sang trạng thái "Đang đóng gói"?${sentence}`);
    expect(changes).toHaveLength(0);
  });

  it("says the money received is not refunded when a paid order at 60 is cancelled (AC-023-95)", async () => {
    const box = await openFor(next(63, "Khách hủy", "restore"), {
      status: 60,
      totalAmount: 5_000_000,
      balanceAmount: 3_000_000,
    });
    expect(box).toHaveAccessibleDescription(/Số tiền đã thu 2\.000\.000 đ sẽ không được hệ thống hoàn lại\.$/);
  });

  it.each([
    ["nothing was received", { status: 60, totalAmount: 1000, balanceAmount: 1000 }],
    ["the order is not at 60", { status: 56, totalAmount: 1000, balanceAmount: 0 }],
  ])("says nothing about money when %s", async (_name, extra) => {
    const box = await openFor(next(63, "Khách hủy", "restore"), extra);
    expect(box).not.toHaveAccessibleDescription(/hoàn lại\./);
    expect(box).not.toHaveAccessibleDescription(/Số tiền đã thu/);
  });

  it("sends nothing when the user declines, and returns the focus to the chevron", async () => {
    await openFor(PACK);
    await press("Huỷ");
    await noDialog();
    expect(changes).toHaveLength(0);
    expect(api.listCalls()).toHaveLength(1);
    await waitFor(() => expect(chevron()).toHaveFocus());
  });

  it("works by keyboard: open the menu, choose, Esc returns the focus, then confirm (AC-023-77)", async () => {
    list(confirmed([PACK]));
    await renderScreen();
    const pick = async () => {
      await userEvent.keyboard("{Enter}");
      await waitFor(() => expect(screen.getByRole("menuitem", { name: PACK.statusName })).toHaveFocus());
      await userEvent.keyboard("{Enter}");
      await screen.findByRole("dialog");
      expect(dialog().contains(document.activeElement)).toBe(true);
    };
    chevron().focus();
    await pick();
    await userEvent.keyboard("{Escape}");
    await noDialog();
    await waitFor(() => expect(chevron()).toHaveFocus());
    expect(changes).toHaveLength(0);

    await pick();
    await userEvent.tab();
    await userEvent.tab();
    expect(confirmButton()).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await noDialog();
    expect(changes).toHaveLength(1);
  });
});

describe("focus after the dialog while the menu is still closing (AC-023-77)", () => {
  /**
   * In a browser the menu stays mounted for its exit animation, so the chosen item is still in the page
   * when the dialog opens and closes. jsdom runs no animation: naming one makes Radix wait for its end.
   */
  function keepClosingMenuMounted() {
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const styles = real(element, pseudo);
      if (element.getAttribute("role") !== "menu") return styles;
      return new Proxy(styles, {
        get(target, property) {
          if (property === "animationName") {
            return element.getAttribute("data-state") === "closed" ? "menu-out" : "menu-in";
          }
          const value: unknown = Reflect.get(target, property);
          return typeof value === "function" ? value.bind(target) : value;
        },
      });
    });
  }

  it.each([
    ["a plain status", PACK, "Escape"],
    ["a plain status", PACK, "Huỷ"],
    ["Đổi kho hàng", OTHER_STORE, "Escape"],
    ["Đổi kho hàng", OTHER_STORE, "Huỷ"],
  ])("returns to the chevron of the row: %s closed with %s", async (_name, target, way) => {
    keepClosingMenuMounted();
    await openFor(target);
    expect(document.querySelector('[role="menu"]'), "the menu is still closing").not.toBeNull();
    if (way === "Escape") await userEvent.keyboard("{Escape}");
    else await press(way);
    await noDialog();
    await waitFor(() => expect(chevron()).toHaveFocus());
  });
});

describe("a successful change (AC-023-82, AC-023-105)", () => {
  it("sends the seen and the target status, closes, and loads the same page with the same filters, tab and sort", async () => {
    list(confirmed([PACK]));
    await renderScreen();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await userEvent.click(screen.getByRole("tab", { name: "Xác nhận" }));
    await userEvent.click(await screen.findByRole("button", { name: "ID" }));
    await screen.findByText(`Sản phẩm ${ID}`);
    await choose(PACK.statusName);
    const before = api.listCalls().length;
    const asked = api.lastList().toString();
    list(confirmed([], { status: 42, statusName: "Đang đóng gói" }));
    await press("Xác nhận");
    await noDialog();
    await waitFor(() => expect(chevron()).toBeDisabled());
    expect(within(screen.getByRole("table")).getByText("Đang đóng gói")).toBeInTheDocument();
    expect(api.listCalls()).toHaveLength(before + 1);
    expect(api.lastList().toString()).toBe(asked);
    expect(changes).toHaveLength(1);
    expect(changes[0].path).toBe(`/api/v1/orders/${makeOrder(ID).id}/status-changes`);
    expect(changes[0].body).toEqual({
      requestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      expectedStatus: 56,
      targetStatus: 42,
    });
  });

  it("lets the badge fall from 2 to 1 to hidden, and the tag follow the answer (AC-023-14)", async () => {
    const stuck = (number: number) =>
      makeOrder(number, { status: 68, statusName: "Hết hàng", statusGroup: "stockPending", nextStatuses: [PACK] });
    const counts = (stockPending: number) => ({ ...NO_COUNTS, stockPending });
    api.list = () => pageOf([stuck(ID), stuck(2615)], 2, 1, counts(2));
    await renderScreen();
    await screen.findByRole("tab", { name: "Cần xử lý 2 đơn" });

    await choose(PACK.statusName);
    api.list = () => pageOf([stuck(2615)], 1, 1, counts(1));
    await press("Xác nhận");
    await screen.findByRole("tab", { name: "Cần xử lý 1 đơn" });
    await screen.findByText("Sản phẩm 2615");

    await choose(PACK.statusName, 2615);
    api.list = () => pageOf([], 0, 1, counts(0));
    await press("Xác nhận");
    await waitFor(() => expect(screen.getByRole("tab", { name: "Cần xử lý" })).toHaveTextContent(/^Cần xử lý$/));
  });

  it("goes to the last page with rows when the change empties a page above 1", async () => {
    const first = Array.from({ length: 50 }, (_, i) => makeOrder(3000 - i));
    let rest = [confirmed([PACK])];
    api.list = (url) => {
      const page = Number(url.searchParams.get("page"));
      return pageOf(page === 1 ? first : rest, 50 + rest.length, page);
    };
    renderWithProviders(<OrderListScreen />);
    await screen.findByText("1 - 50 / 51");
    await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await screen.findByText("51 - 51 / 51");
    await choose(PACK.statusName);
    rest = [];
    await press("Xác nhận");
    await screen.findByText("1 - 50 / 50");
    expect(api.lastList().get("page")).toBe("1");
  });

  it("sends one request when the confirmation is pressed twice, and cannot be closed while it runs", async () => {
    let release!: (r: Response) => void;
    answer = () => new Promise<Response>((resolve) => (release = resolve));
    await openFor(PACK);
    await userEvent.dblClick(confirmButton());
    expect(changes).toHaveLength(1);
    expect(confirmButton()).toBeDisabled();
    expect(within(dialog()).getByRole("button", { name: "Huỷ" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    expect(dialog()).toBeInTheDocument();
    release(changed());
    await noDialog();
  });
});

describe("Đổi kho hàng (AC-023-97, 98)", () => {
  const store = () => within(dialog()).getByRole("combobox", { name: "Cửa hàng mới" });

  it("offers the stores but not the order's own, and cannot be confirmed before one is chosen", async () => {
    await openFor(OTHER_STORE);
    await waitFor(() => expect(store()).toBeEnabled());
    expect(within(store()).getAllByRole("option").map((o) => o.textContent)).toEqual(["Chọn cửa hàng", "Cầu Giấy"]);
    expect(confirmButton()).toBeDisabled();
    await userEvent.selectOptions(store(), CAU_GIAY);
    await press("Xác nhận");
    await noDialog();
    expect(changes[0].body).toEqual({
      requestId: expect.any(String),
      expectedStatus: 56,
      targetStatus: 73,
      expectedDepotId: TAY_SON,
      targetDepotId: CAU_GIAY,
    });
  });

  it("keeps the requestId for the same store and makes a new one for another store", async () => {
    const third = "0193b8a4-0000-7000-8000-000000000003";
    api.depots = () =>
      json({
        items: [
          { id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" },
          { id: CAU_GIAY, code: "CG", name: "Cầu Giấy", type: "store" },
          { id: third, code: "HD", name: "Hà Đông", type: "store" },
        ],
      });
    answer = () => refusal(500);
    await openFor(OTHER_STORE);
    await waitFor(() => expect(store()).toBeEnabled());
    for (const id of [CAU_GIAY, CAU_GIAY, third, CAU_GIAY]) {
      await userEvent.selectOptions(store(), id);
      await press("Xác nhận");
      await within(dialog()).findByRole("alert");
    }
    const ids = changes.map((c) => c.body.requestId);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
    expect(ids[3]).toBe(ids[0]);
  });

  it("shows a message instead of the select when the stores cannot be loaded", async () => {
    api.depots = () => refusal(500);
    await openFor(OTHER_STORE);
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent("Không tải được danh sách cửa hàng.");
    expect(within(dialog()).queryByRole("combobox")).toBeNull();
    expect(confirmButton()).toBeDisabled();
  });
});

describe("a refused or failed change (technical-design §27.5 'After the answer')", () => {
  it.each([
    ["409 orderChanged", () => refusal(409, "orderChanged"), "Đơn hàng đã được thay đổi. Danh sách sẽ được tải lại."],
    ["404", () => refusal(404), "Đơn hàng không còn tồn tại."],
  ])("%s: says so, removes the confirmation and reloads at once (AC-023-102)", async (_name, response, message) => {
    answer = response;
    const box = await openFor(PACK);
    const before = api.listCalls().length;
    // The order behind the dialog changes: the dialog keeps its own copy and its text.
    list(confirmed([], { status: 68, statusName: "Hết hàng" }));
    await press("Xác nhận");
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent(message);
    expect(within(dialog()).queryByRole("button", { name: "Xác nhận" })).toBeNull();
    await waitFor(() => expect(api.listCalls()).toHaveLength(before + 1));
    expect(box).toHaveAccessibleDescription('Chuyển đơn hàng 2614 sang trạng thái "Đang đóng gói"?');
    await press("Đóng");
    await noDialog();
    expect(api.listCalls()).toHaveLength(before + 1);
  });

  it.each([
    ["422 transitionNotAllowed", () => refusal(422, "transitionNotAllowed")],
    ["409 requestMismatch", () => refusal(409, "requestMismatch")],
  ])("%s: says the status cannot be changed and reloads when the dialog closes", async (_name, response) => {
    answer = response;
    await openFor(PACK);
    const before = api.listCalls().length;
    await press("Xác nhận");
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent("Không thể chuyển trạng thái này.");
    expect(within(dialog()).queryByRole("button", { name: "Xác nhận" })).toBeNull();
    expect(api.listCalls()).toHaveLength(before);
    await userEvent.keyboard("{Escape}");
    await noDialog();
    await waitFor(() => expect(api.listCalls()).toHaveLength(before + 1));
  });

  it("422 stockInsufficient: one line for each short product, and the dialog stays (AC-023-98)", async () => {
    answer = () =>
      refusal(422, "stockInsufficient", {
        stockErrors: [
          { productId: "a", productName: "Lattafa Khamrah", requested: 3, available: 2 },
          { productId: "b", productName: "Gucci Bloom", requested: 5, available: 0 },
        ],
      });
    await openFor(next(68, "Hết hàng", "hold"));
    await press("Xác nhận");
    const alert = await within(dialog()).findByRole("alert");
    expect(within(alert).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Lattafa Khamrah: cần 3, có 2",
      "Gucci Bloom: cần 5, có 0",
    ]);
    expect(confirmButton()).toBeEnabled();
    expect(api.listCalls()).toHaveLength(1);
  });

  it.each<[string, () => Response | Promise<Response>, string]>([
    ["409 conflict", () => refusal(409, "conflict"), "Hệ thống đang bận, vui lòng thử lại."],
    ["500", () => refusal(500), "Không đổi được trạng thái đơn hàng. Vui lòng thử lại.Trace: 00-trace-67"],
    [
      "a network failure",
      () => Promise.reject(new TypeError("offline")),
      "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.",
    ],
  ])("%s: says so, and the confirm button retries with the same requestId (AC-023-104)", async (_name, response, message) => {
    answer = response;
    await openFor(PACK);
    await press("Xác nhận");
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent(message);
    expect(api.listCalls()).toHaveLength(1);
    answer = changed;
    await press("Xác nhận");
    await noDialog();
    expect(changes).toHaveLength(2);
    expect(changes[1].body.requestId).toBe(changes[0].body.requestId);
    await waitFor(() => expect(api.listCalls()).toHaveLength(2));
  });

  it("makes a new requestId for a dialog opened again", async () => {
    answer = () => refusal(500);
    await openFor(PACK);
    await press("Xác nhận");
    await within(dialog()).findByRole("alert");
    await press("Huỷ");
    await noDialog();
    await choose(PACK.statusName);
    await press("Xác nhận");
    expect(changes[1].body.requestId).not.toBe(changes[0].body.requestId);
  });
});
