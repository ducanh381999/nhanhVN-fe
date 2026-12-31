/**
 * The page /orders and the dashboard link (BR-129, AC-023-24, AC-023-3; technical-design §26.5 "Page"):
 * `status` and `depotId` read from the address, bad values ignored, the store of the link applied before
 * the first list request, and a link followed while the page is already open. The page function is
 * called as the server calls it and its element is rendered.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { act, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import OrdersPage from "@/app/(protected)/orders/page";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import {
  CAU_GIAY,
  DEPOTS,
  TAY_SON,
  UNKNOWN_STORE,
  json,
  makeOrder,
  pageOf,
  problem,
  stubApi,
  type ApiStub,
} from "./order-test-support";

let api: ApiStub;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-30T05:00:00Z"));
  api = stubApi();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Params = Record<string, string | string[] | undefined>;
/** The element the server would send for this address. */
const pageFor = (params: Params) => OrdersPage({ searchParams: Promise.resolve(params) });

function StoreProbe() {
  const { depotId, setDepotId } = useDepotFilter();
  return (
    <>
      <span data-testid="header-store">{depotId ?? "all"}</span>
      <button type="button" onClick={() => setDepotId(CAU_GIAY)}>
        header Cầu Giấy
      </button>
    </>
  );
}

async function openLink(params: Params) {
  return renderWithProviders(
    <>
      <StoreProbe />
      {await pageFor(params)}
    </>,
  );
}

/** The screen of another address in the same render tree, as a client navigation does. */
async function followLink(view: ReturnType<typeof renderWithProviders>, params: Params) {
  view.rerender(
    <>
      <StoreProbe />
      {await pageFor(params)}
    </>,
  );
}

const loaded = () => screen.findByText("Sản phẩm 2609");
const press = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
const statusSelect = () => screen.getByRole("combobox", { name: "Trạng thái" });
const storeSelect = () => screen.getByRole("combobox", { name: "Cửa hàng" });
const selectedName = (select: HTMLElement) =>
  (within(select).getAllByRole("option") as HTMLOptionElement[]).find((o) => o.selected)?.textContent;

describe("the page function (technical-design §26.5)", () => {
  it("passes a good status and store as props and keys the screen by them", async () => {
    const element = await pageFor({ status: "55", depotId: TAY_SON });
    expect(element.props).toEqual({ initialStatus: 55, initialDepotId: TAY_SON });
    expect(element.key).toBe(`55|${TAY_SON}`);
  });

  it("passes nothing for an address without them", async () => {
    const element = await pageFor({});
    expect(element.props).toEqual({ initialStatus: undefined, initialDepotId: undefined });
    expect(element.key).toBe("|");
  });

  it("ignores a status that is not one of the 18 codes and an id that is not a uuid", async () => {
    const element = await pageFor({ status: "99", depotId: "tay-son" });
    expect(element.props).toEqual({ initialStatus: undefined, initialDepotId: undefined });
    expect(element.key).toBe("|");
  });

  it("gives another key to another link, so the screen starts again", async () => {
    const keys = await Promise.all([
      pageFor({ status: "55" }),
      pageFor({ status: "54" }),
      pageFor({ status: "55", depotId: TAY_SON }),
      pageFor({ depotId: TAY_SON }),
    ]).then((els) => els.map((e) => e.key));
    expect(new Set(keys).size).toBe(4);
  });
});

describe("the dashboard link (BR-129, AC-023-24)", () => {
  it("shows the status and the store of the link and lists only those, with the default range", async () => {
    await openLink({ status: "55", depotId: TAY_SON });
    await loaded();
    expect(api.listCalls()).toHaveLength(1);
    expect(Object.fromEntries(api.lastList())).toEqual({
      page: "1",
      pageSize: "50",
      sort: "-createdAt",
      depotId: TAY_SON,
      status: "55",
      from: "2026-10-31",
      to: "2026-12-30",
    });
    await waitFor(() => expect(statusSelect()).toBeEnabled());
    expect(statusSelect()).toHaveValue("55");
    expect(selectedName(statusSelect())).toBe("Đang xác nhận");
    expect(storeSelect()).toHaveValue(TAY_SON);
    expect(selectedName(storeSelect())).toBe("Tây Sơn");
    expect(screen.getByTestId("header-store")).toHaveTextContent(TAY_SON);
    expect(screen.getByLabelText("Ngày tạo: từ ngày")).toHaveValue("2026-10-31");
    expect(screen.getByLabelText("Ngày tạo: đến ngày")).toHaveValue("2026-12-30");
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
  });

  it("opens with the status alone when the link has no store, and leaves the store as it is", async () => {
    await openLink({ status: "55" });
    await loaded();
    expect(api.lastList().get("status")).toBe("55");
    expect(api.lastList().has("depotId")).toBe(false);
    expect(screen.getByTestId("header-store")).toHaveTextContent("all");
  });

  it("keeps the store the user chose in the header when the link names none", async () => {
    const view = await openLink({});
    await loaded();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    await userEvent.click(screen.getByRole("button", { name: "header Cầu Giấy" }));
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(CAU_GIAY));
    await followLink(view, { status: "55" });
    await waitFor(() => expect(api.lastList().get("status")).toBe("55"));
    expect(api.lastList().get("depotId")).toBe(CAU_GIAY);
    expect(screen.getByTestId("header-store")).toHaveTextContent(CAU_GIAY);
  });

  it("applies the store of the link over the one in the header", async () => {
    const view = await openLink({});
    await loaded();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    await userEvent.click(screen.getByRole("button", { name: "header Cầu Giấy" }));
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(CAU_GIAY));
    await followLink(view, { status: "55", depotId: TAY_SON });
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(TAY_SON));
    expect(api.lastList().get("status")).toBe("55");
    expect(screen.getByTestId("header-store")).toHaveTextContent(TAY_SON);
  });

  it("keeps the link's status when a tab is opened: both must hold (BR-113)", async () => {
    await openLink({ status: "55" });
    await loaded();
    await userEvent.click(screen.getByRole("tab", { name: "Đang chuyển" }));
    await waitFor(() => expect(api.lastList().get("statusGroup")).toBe("shipping"));
    expect(api.lastList().get("status")).toBe("55");
  });

  it("lets the user clear the status of the link and press Lọc", async () => {
    await openLink({ status: "55" });
    await loaded();
    await waitFor(() => expect(statusSelect()).toBeEnabled());
    await userEvent.selectOptions(statusSelect(), "Tất cả trạng thái");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().has("status")).toBe(false));
  });

  it("keeps the link's status when the user goes from a tab back to Tất cả", async () => {
    await openLink({ status: "42" });
    await loaded();
    await userEvent.click(screen.getByRole("tab", { name: "In & đóng gói" }));
    await userEvent.click(screen.getByRole("tab", { name: "Tất cả" }));
    await waitFor(() => expect(api.lastList().has("statusGroup")).toBe(false));
    expect(api.lastList().get("status")).toBe("42");
  });
});

describe("bad link values (AC-023-24)", () => {
  it.each([
    ["a status outside the 18 codes", { status: "99" }],
    ["a status that is not a number", { status: "abc" }],
    ["a status with letters after the digits", { status: "55abc" }],
    ["a repeated status", { status: ["54", "55"] }],
  ] as [string, Params][])("ignores %s and opens the default list", async (_name, params) => {
    await openLink(params);
    await loaded();
    expect(api.lastList().has("status")).toBe(false);
    await waitFor(() => expect(statusSelect()).toBeEnabled());
    expect(statusSelect()).toHaveValue("");
  });

  it.each([
    ["a store id that is not a uuid", { depotId: "tay-son" }],
    ["a store name", { depotId: "Tây Sơn" }],
    ["a repeated store", { depotId: [TAY_SON, CAU_GIAY] }],
  ] as [string, Params][])("ignores %s and opens with every store", async (_name, params) => {
    await openLink(params);
    await loaded();
    expect(api.listCalls().every((u) => !u.searchParams.has("depotId"))).toBe(true);
    expect(screen.getByTestId("header-store")).toHaveTextContent("all");
  });

  it("keeps the good value when the other one is bad", async () => {
    await openLink({ status: "99", depotId: TAY_SON });
    await loaded();
    expect(api.lastList().get("depotId")).toBe(TAY_SON);
    expect(api.lastList().has("status")).toBe(false);
  });

  it("never reads a name or a phone from the address", async () => {
    await openLink({ customer: "Khánh Linh", phone: "0981615863", number: "2614", product: "valentino" });
    await loaded();
    expect(api.lastList().has("customer")).toBe(false);
    expect(api.lastList().has("number")).toBe(false);
    expect(api.lastList().has("product")).toBe(false);
    expect(screen.getByLabelText("Khách hàng")).toHaveValue("");
    expect(screen.getByLabelText("ID")).toHaveValue("");
  });

  it("drops a store uuid that is not in the store list, and never lists with it", async () => {
    await openLink({ depotId: UNKNOWN_STORE });
    await loaded();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    expect(api.listCalls().every((u) => u.searchParams.get("depotId") !== UNKNOWN_STORE)).toBe(true);
    expect(api.lastList().has("depotId")).toBe(false);
    expect(screen.getByTestId("header-store")).toHaveTextContent("all");
    expect(storeSelect()).toHaveValue("");
  });
});

describe("the first request waits for the store of the link (technical-design §26.5)", () => {
  it("asks nothing until the store list has loaded, then asks once with the store", async () => {
    let release!: (r: Response) => void;
    api.depots = () => new Promise<Response>((resolve) => (release = resolve));
    await openLink({ status: "55", depotId: CAU_GIAY });
    expect(await screen.findByRole("status", { name: "Đang tải" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Danh sách đơn hàng" })).toBeInTheDocument();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(api.listCalls()).toHaveLength(0);
    expect(screen.queryByRole("table")).toBeNull();
    release(json({ items: DEPOTS }));
    await loaded();
    expect(api.listCalls()).toHaveLength(1);
    expect(api.lastList().get("depotId")).toBe(CAU_GIAY);
    expect(api.lastList().get("status")).toBe("55");
    expect(screen.getByTestId("header-store")).toHaveTextContent(CAU_GIAY);
    expect(storeSelect()).toHaveValue(CAU_GIAY);
  });

  it("never asks for the unfiltered list: every request carries the store", async () => {
    await openLink({ depotId: CAU_GIAY });
    await loaded();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(api.listCalls().length).toBeGreaterThan(0);
    expect(api.listCalls().every((u) => u.searchParams.get("depotId") === CAU_GIAY)).toBe(true);
  });

  it("applies the id as it is when the store list cannot be loaded", async () => {
    api.depots = () => problem(500);
    await openLink({ depotId: CAU_GIAY });
    await loaded();
    expect(api.listCalls()).toHaveLength(1);
    expect(api.lastList().get("depotId")).toBe(CAU_GIAY);
    expect(screen.getByTestId("header-store")).toHaveTextContent(CAU_GIAY);
  });

  it("does not wait at all when the link names no store", async () => {
    api.depots = () => new Promise<Response>(() => {});
    await openLink({ status: "55" });
    await loaded();
    expect(api.lastList().get("status")).toBe("55");
  });
});

describe("a link followed while the list is open (AC-023-24)", () => {
  it("starts again from the new link: filters, tab, page and sort are reset", async () => {
    const all = Array.from({ length: 51 }, (_, i) => makeOrder(3000 - i));
    api.list = (url) => {
      const page = Number(url.searchParams.get("page"));
      return pageOf(all.slice((page - 1) * 50, page * 50), all.length, page);
    };
    const view = await openLink({ status: "55", depotId: TAY_SON });
    await screen.findByText("1 - 50 / 51");
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("customer")).toBe("linh"));
    await userEvent.click(screen.getByRole("tab", { name: "Xác nhận" }));
    await userEvent.click(screen.getByRole("button", { name: "ID" }));
    await waitFor(() => expect(api.lastList().get("sort")).toBe("number"));
    await screen.findByText("1 - 50 / 51");
    await press("Trang sau");
    await waitFor(() => expect(api.lastList().get("page")).toBe("2"));

    await followLink(view, { status: "54", depotId: CAU_GIAY });
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(CAU_GIAY));
    await screen.findByText("1 - 50 / 51");
    expect(Object.fromEntries(api.lastList())).toEqual({
      page: "1",
      pageSize: "50",
      sort: "-createdAt",
      depotId: CAU_GIAY,
      status: "54",
      from: "2026-10-31",
      to: "2026-12-30",
    });
    expect(screen.getByLabelText("Khách hàng")).toHaveValue("");
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
    expect(selectedName(statusSelect())).toBe("Mới");
    expect(selectedName(storeSelect())).toBe("Cầu Giấy");
    expect(screen.getByRole("columnheader", { name: "ID" })).toHaveAttribute("aria-sort", "none");
  });

  it("never asks for the new link's status with the old link's store", async () => {
    const view = await openLink({ status: "55", depotId: TAY_SON });
    await loaded();
    const before = api.listCalls().length;
    await followLink(view, { status: "54", depotId: CAU_GIAY });
    await waitFor(() => expect(api.listCalls().length).toBeGreaterThan(before));
    const after = api.listCalls().slice(before).map((u) => [u.searchParams.get("status"), u.searchParams.get("depotId")]);
    expect(after).toEqual([["54", CAU_GIAY]]);
  });

  it("keeps what was typed when the address is the same", async () => {
    const view = await openLink({ status: "55", depotId: TAY_SON });
    await loaded();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await followLink(view, { status: "55", depotId: TAY_SON });
    expect(screen.getByLabelText("Khách hàng")).toHaveValue("linh");
  });

  it("goes to the default list when the user follows a link to /orders alone", async () => {
    const view = await openLink({ status: "55", depotId: TAY_SON });
    await loaded();
    await followLink(view, {});
    await waitFor(() => expect(api.lastList().has("status")).toBe(false));
    expect(screen.getByLabelText("Ngày tạo: từ ngày")).toHaveValue("2026-10-31");
  });
});

describe("the header selector with a link (AC-023-3)", () => {
  it("follows a change of the store after the link was applied", async () => {
    await openLink({ depotId: TAY_SON });
    await loaded();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    await userEvent.click(screen.getByRole("button", { name: "header Cầu Giấy" }));
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(CAU_GIAY));
    expect(storeSelect()).toHaveValue(CAU_GIAY);
  });

  it("lets Lọc change the store of the link", async () => {
    await openLink({ depotId: TAY_SON });
    await loaded();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    await userEvent.selectOptions(storeSelect(), CAU_GIAY);
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(CAU_GIAY));
    expect(screen.getByTestId("header-store")).toHaveTextContent(CAU_GIAY);
  });
});
