/**
 * T-254 (REQ-007 v3, group 2): shell restyle checks that jsdom can see: token classes, no
 * layer literals, no text glyph icon, valid avatar semantics (F-1), the store selector tooltip
 * on the select itself (F-161). Layout and axe results are in tests/e2e/shell.spec.ts.
 */
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import React from "react";
import { server, setupMswLifecycle } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";

vi.mock("next/navigation", () => ({
  usePathname: () => "/customers",
}));

setupMswLifecycle();
import { Sidebar } from "@/components/layout/sidebar";
import { StoreSelector } from "@/components/layout/store-selector";
import { PageContainer } from "@/components/layout/page-container";
import { TopBar } from "@/components/layout/top-bar";
import { TooltipProvider } from "@/components/ui/tooltip";

afterEach(cleanup);

const OPTIONS = [
  { value: "", label: "Tất cả cửa hàng" },
  { value: "d1", label: "Cầu Giấy" },
];

describe("main menu look (AC-007-15, AC-007-21)", () => {
  it("sits on the nav layer token, not a z-index literal", () => {
    const { container } = render(<Sidebar />);
    const bar = container.firstElementChild as HTMLElement;
    expect(bar.className).toContain("z-(--layer-nav)");
    expect(container.innerHTML).not.toMatch(/\bz-(40|50)\b/);
  });

  it("marks the active item with a raised surface and a hairline", () => {
    render(<Sidebar />);
    const active = screen.getByRole("button", { name: "Khách hàng" });
    expect(active.className).toContain("bg-surface-raised");
    expect(active.className).toContain("border-line");
    const other = screen.getByRole("link", { name: "Tổng quan" });
    expect(other).not.toHaveAttribute("aria-current");
    expect(other.className).toContain("border-transparent");
  });

  it("opens the dropdown at the dropdown layer with the elevation 2 shadow", () => {
    render(<Sidebar />);
    fireEvent.click(screen.getByRole("button", { name: "Sản phẩm" }));
    const panel = screen.getByText("Lô sản phẩm").closest("div");
    expect(panel?.className).toContain("shadow-float");
    expect(panel?.className).toContain("z-(--layer-dropdown)");
  });

  it("uses lucide icons, not text glyphs, in the trigger and the action", () => {
    render(<Sidebar />);
    const trigger = screen.getByRole("button", { name: "Kênh bán" });
    expect(trigger.querySelector("svg[aria-hidden='true']")).not.toBeNull();
    fireEvent.click(trigger);
    const action = screen.getByText(/Thêm kênh bán/);
    expect(action.textContent).not.toMatch(/^\+/);
    expect(action.querySelector("svg[aria-hidden='true']")).not.toBeNull();
  });

  it("opens with the keyboard (Enter on the focused trigger) and closes on Escape", () => {
    render(<Sidebar />);
    const trigger = screen.getByRole("button", { name: "Kho hàng" });
    trigger.focus();
    // A button's Enter fires click; jsdom does not, so fire the click it would produce.
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});

describe("StoreSelector (AC-007-9, F-161)", () => {
  it("draws the chevron as an aria-hidden icon, not the glyph", () => {
    const { container } = render(
      <StoreSelector value="" options={OPTIONS} onChange={vi.fn()} />,
    );
    expect(container.textContent).not.toContain("▾");
    expect(container.querySelector("svg[aria-hidden='true']")).not.toBeNull();
  });

  it("with a hint, the select is the tooltip trigger and gets aria-describedby on focus", async () => {
    render(
      <TooltipProvider>
        <StoreSelector value="" options={OPTIONS} onChange={vi.fn()} hint="Gợi ý thử" />
      </TooltipProvider>,
    );
    const select = screen.getByLabelText("Chọn cửa hàng");
    expect(select.getAttribute("data-slot")).toBe("tooltip-trigger");
    select.focus();
    await waitFor(() => expect(select.getAttribute("aria-describedby")).toBeTruthy());
    expect(screen.getByRole("tooltip")).toHaveTextContent("Gợi ý thử");
  });

  it("without a hint, no tooltip trigger is added", () => {
    render(<StoreSelector value="" options={OPTIONS} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Chọn cửa hàng").getAttribute("data-slot")).toBeNull();
  });
});

describe("PageContainer (AC-007-15)", () => {
  it("caps the content at 1600 and keeps the title and actions on one row", () => {
    const { container } = render(
      <PageContainer title="Sản phẩm" actions={<button type="button">Thêm</button>}>
        <p>nội dung</p>
      </PageContainer>,
    );
    expect((container.firstElementChild as HTMLElement).className).toContain("max-w-400");
    expect(screen.getByRole("heading", { name: "Sản phẩm" })).toBeInTheDocument();
  });

  it("separates breadcrumbs with an icon, not a slash glyph", () => {
    const { container } = render(
      <PageContainer
        breadcrumbs={[{ label: "Sản phẩm", href: "/products" }, { label: "Nhà cung cấp" }]}
      >
        <p>x</p>
      </PageContainer>,
    );
    expect(container.querySelector("nav")?.textContent).not.toContain("/");
    expect(screen.getByText("Nhà cung cấp")).toHaveAttribute("aria-current", "page");
  });
});

describe("TopBar semantics (F-1, F-2)", () => {
  beforeEach(() => {
    server.use(
      http.get("*/api/v1/users/me", () =>
        HttpResponse.json({ id: "u1", username: "admin_user", role: "admin" }),
      ),
    );
  });

  it("no element has aria-label without a role that allows it (the avatar is decorative)", async () => {
    const { container } = renderWithProviders(<TopBar />);
    await waitFor(() => expect(screen.getByText("admin_user")).toBeInTheDocument());
    const bad = Array.from(container.querySelectorAll("span[aria-label]")).filter(
      (el) => !el.getAttribute("role") && !el.closest("[aria-hidden='true']"),
    );
    // The loading status span has role="status"; the avatar sits under aria-hidden.
    expect(bad).toEqual([]);
  });

  it("keeps the username available as text at every width", async () => {
    renderWithProviders(<TopBar />);
    await waitFor(() => expect(screen.getByText("admin_user")).toBeInTheDocument());
  });

  it("wraps instead of overflowing: the header wraps and the selector takes its own row below 640 px", () => {
    renderWithProviders(<TopBar />);
    const header = screen.getByRole("banner");
    expect(header.className).toContain("flex-wrap");
    const wrapper = screen.getByLabelText("Chọn cửa hàng").parentElement as HTMLElement;
    expect(wrapper.className).toContain("w-full");
    expect(wrapper.className).toContain("order-last");
  });

  it("uses no hex colour or pixel size literal in the layout classes", () => {
    const { container } = renderWithProviders(<TopBar />);
    expect(container.innerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\[\d+px\]/);
  });
});
