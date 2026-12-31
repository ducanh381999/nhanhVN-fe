/**
 * OrderTabs: nine tabs in the order of BR-113, the disabled four, the badges of BR-114 and the keyboard
 * (AC-023-6, 11, 13, 77). The component takes the counts as props and fetches nothing.
 */
import React, { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen, within } from "../test-utils/render";
import { ORDER_TABS, OrderTabs, statusGroupOfTab, type OrderTabKey } from "@/features/orders/OrderTabs";
import type { OrderTabCounts } from "@/features/orders/types";

const COUNTS: OrderTabCounts = { processing: 4, warehouse: 0, shipping: 2, stockPending: 1 };

function renderTabs(counts: OrderTabCounts | null = null, active: OrderTabKey = "all", onSelect = vi.fn()) {
  renderWithProviders(
    <OrderTabs active={active} counts={counts} onSelect={onSelect} label="Nhóm đơn hàng" tabId={(k) => `t-${k}`} panelId="panel" />,
  );
  return onSelect;
}

/** The tabs with their own state, so the keyboard test can see where focus goes. */
function Controlled() {
  const [active, setActive] = useState<OrderTabKey>("all");
  return (
    <OrderTabs active={active} counts={null} onSelect={setActive} label="Nhóm đơn hàng" tabId={(k) => `t-${k}`} panelId="panel" />
  );
}

describe("the strip (BR-113, AC-023-6)", () => {
  it("has the nine tabs in order, with Tất cả selected", () => {
    renderTabs();
    const tabs = within(screen.getByRole("tablist", { name: "Nhóm đơn hàng" })).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual([
      "Tất cả",
      "Xác nhận thanh toán",
      "Xác nhận",
      "In & đóng gói",
      "Đang chuyển",
      "Cần xử lý",
      "Thanh toán",
      "Khiếu nại",
      "GH1P",
    ]);
    expect(tabs.map((t) => t.getAttribute("aria-selected"))).toEqual([
      "true", "false", "false", "false", "false", "false", "false", "false", "false",
    ]);
    expect(ORDER_TABS).toHaveLength(9);
  });

  it.each([["Xác nhận thanh toán"], ["Thanh toán"], ["Khiếu nại"], ["GH1P"]])(
    "%s is disabled with the hint and opens nothing",
    async (name) => {
      const onSelect = renderTabs();
      const tab = screen.getByRole("tab", { name });
      expect(tab).toBeDisabled();
      expect(tab).toHaveAttribute("title", "Chưa hỗ trợ");
      await userEvent.click(tab);
      expect(onSelect).not.toHaveBeenCalled();
    },
  );

  it.each([["Tất cả"], ["Xác nhận"], ["In & đóng gói"], ["Đang chuyển"], ["Cần xử lý"]])("%s is usable", (name) => {
    renderTabs();
    const tab = screen.getByRole("tab", { name });
    expect(tab).toBeEnabled();
    expect(tab).not.toHaveAttribute("title");
  });

  it("reports the key of a pressed tab", async () => {
    const onSelect = renderTabs();
    await userEvent.click(screen.getByRole("tab", { name: "In & đóng gói" }));
    expect(onSelect).toHaveBeenCalledWith("warehouse");
  });

  it("links the selected tab to its panel", () => {
    renderTabs(null, "shipping");
    expect(screen.getByRole("tab", { name: "Đang chuyển" })).toHaveAttribute("aria-controls", "panel");
    expect(screen.getByRole("tab", { name: "Tất cả" })).not.toHaveAttribute("aria-controls");
  });
});

describe("the group each tab sends (BR-113)", () => {
  it("is the status group of the four work tabs and nothing for the others", () => {
    expect(statusGroupOfTab("processing")).toBe("processing");
    expect(statusGroupOfTab("warehouse")).toBe("warehouse");
    expect(statusGroupOfTab("shipping")).toBe("shipping");
    expect(statusGroupOfTab("stockPending")).toBe("stockPending");
    for (const key of ["all", "confirmPayment", "payment", "complaint", "gh1p"] as const) {
      expect(statusGroupOfTab(key)).toBeNull();
    }
  });
});

describe("the badges (BR-114, AC-023-11, 13)", () => {
  it("shows the count of a tab with orders, red on Cần xử lý and blue on the others", () => {
    renderTabs(COUNTS);
    const confirm = screen.getByRole("tab", { name: "Xác nhận 4 đơn" });
    const shipping = screen.getByRole("tab", { name: "Đang chuyển 2 đơn" });
    const queue = screen.getByRole("tab", { name: "Cần xử lý 1 đơn" });
    expect(within(confirm).getByText("4")).toHaveClass("bg-accent");
    expect(within(shipping).getByText("2")).toHaveClass("bg-accent");
    expect(within(queue).getByText("1")).toHaveClass("bg-danger");
    expect(within(queue).getByText("1")).not.toHaveClass("bg-accent");
  });

  it("hides the badge of a tab with 0, and Tất cả never has one", () => {
    renderTabs(COUNTS);
    expect(screen.getByRole("tab", { name: "In & đóng gói" })).toHaveTextContent(/^In & đóng gói$/);
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveTextContent(/^Tất cả$/);
  });

  it("shows no badge while there are no counts", () => {
    renderTabs(null);
    expect(document.querySelectorAll("[class*='rounded-full']")).toHaveLength(0);
  });

  it("shows no badge when every count is 0", () => {
    renderTabs({ processing: 0, warehouse: 0, shipping: 0, stockPending: 0 });
    expect(document.querySelectorAll("[class*='rounded-full']")).toHaveLength(0);
  });

  it("never puts a badge on a disabled tab", () => {
    renderTabs(COUNTS);
    for (const name of ["Xác nhận thanh toán", "Thanh toán", "Khiếu nại", "GH1P"]) {
      expect(screen.getByRole("tab", { name })).toHaveTextContent(new RegExp(`^${name}$`));
    }
  });

  it("reads a count written as digits and writes a thousand with a dot", () => {
    renderTabs({ processing: "7", warehouse: 1500, shipping: 0, stockPending: 0 });
    expect(screen.getByRole("tab", { name: "Xác nhận 7 đơn" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "In & đóng gói 1.500 đơn" })).toBeInTheDocument();
  });
});

describe("the keyboard (AC-023-77)", () => {
  it("makes only the selected tab a Tab stop", () => {
    renderTabs(null, "warehouse");
    const stops = screen.getAllByRole("tab").filter((t) => t.getAttribute("tabindex") === "0");
    expect(stops.map((t) => t.textContent)).toEqual(["In & đóng gói"]);
  });

  it("moves right and left over the usable tabs, skipping the disabled ones, and wraps", async () => {
    renderWithProviders(<Controlled />);
    const all = screen.getByRole("tab", { name: "Tất cả" });
    all.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Xác nhận" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Xác nhận" })).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Cần xử lý" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Cần xử lý" })).toHaveFocus();
  });

  it("jumps to the first and the last usable tab with Home and End", async () => {
    renderWithProviders(<Controlled />);
    screen.getByRole("tab", { name: "Tất cả" }).focus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Cần xử lý" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "GH1P" })).toHaveAttribute("aria-selected", "false");
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveFocus();
  });

  it("selects the focused tab with Enter and Space", async () => {
    const onSelect = renderTabs();
    const tab = screen.getByRole("tab", { name: "Đang chuyển" });
    tab.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onSelect).toHaveBeenLastCalledWith("shipping");
  });

  it("leaves other keys alone", async () => {
    const onSelect = renderTabs();
    screen.getByRole("tab", { name: "Tất cả" }).focus();
    await userEvent.keyboard("a{ArrowDown}");
    expect(onSelect).not.toHaveBeenCalled();
  });
});
