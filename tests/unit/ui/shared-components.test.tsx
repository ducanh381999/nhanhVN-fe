/**
 * T-253: the shared component set restyled through tokens (AC-007-15, -27, -28) and the new
 * components Table, Skeleton, Alert, Drawer and buttonClasses(). Class checks are limited to
 * the contract of each component (a token class, not a visual value); no backend calls.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React, { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { Menu, MenuItem } from "@/components/ui/menu";
import { Select } from "@/components/ui/select";
import { Skeleton, SkeletonRows, SkeletonTableRows } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { Toggle } from "@/components/ui/toggle";

afterEach(cleanup);

describe("Button and buttonClasses", () => {
  it("gives a link the same classes as the Button of the same variant and size", () => {
    render(
      <>
        <Button variant="primary" size="md">Lưu</Button>
        <a href="/x" className={buttonClasses("primary", "md")}>Thêm</a>
      </>,
    );
    const button = screen.getByRole("button", { name: "Lưu" });
    const link = screen.getByRole("link", { name: "Thêm" });
    expect(link.className).toBe(button.className);
  });

  it("fills the destructive variant with the danger token so its label stays readable", () => {
    render(<Button variant="destructive">Xoá</Button>);
    const button = screen.getByRole("button", { name: "Xoá" });
    expect(button).toHaveClass("bg-danger", "text-white");
    expect(button).not.toHaveClass("bg-danger-600");
  });

  it("lets a caller class override a default of the same group", () => {
    render(<Button className="px-2">Một</Button>);
    const button = screen.getByRole("button", { name: "Một" });
    expect(button).toHaveClass("px-2");
    expect(button).not.toHaveClass("px-4");
  });

  it("shows a status spinner and disables itself while loading", () => {
    render(<Button loading>Lưu</Button>);
    const button = screen.getByRole("button", { name: "Lưu" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps the status name on the spinner when the button has no label", () => {
    render(<Button loading />);
    expect(screen.getByRole("status", { name: "Đang xử lý" })).toBeInTheDocument();
  });

  it("has a focus ring token on every variant", () => {
    render(<Button variant="ghost">Mở</Button>);
    expect(screen.getByRole("button", { name: "Mở" })).toHaveClass("focus-visible:ring-ring");
  });
});

describe("Table family", () => {
  function Sample({ selected = false, compact = false }: { selected?: boolean; compact?: boolean }) {
    return (
      <Table label="Danh sách mẫu" aria-label="Danh sách mẫu" compact={compact}>
        <THead>
          <Tr>
            <Th>Mã</Th>
            <Th numeric>Số lượng</Th>
          </Tr>
        </THead>
        <TBody>
          <Tr selected={selected}>
            <Td code>SP-001</Td>
            <Td numeric>1.200</Td>
          </Tr>
        </TBody>
      </Table>
    );
  }

  it("renders a semantic table with column headers scoped to the column", () => {
    render(<Sample />);
    expect(screen.getByRole("table", { name: "Danh sách mẫu" })).toBeInTheDocument();
    const headers = screen.getAllByRole("columnheader");
    expect(headers.map((h) => h.textContent)).toEqual(["Mã", "Số lượng"]);
    headers.forEach((h) => expect(h).toHaveAttribute("scope", "col"));
  });

  it("sets figures right-aligned, mono and tabular, and codes mono", () => {
    render(<Sample />);
    expect(screen.getByRole("cell", { name: "1.200" })).toHaveClass("text-right", "font-mono", "tabular-nums");
    expect(screen.getByRole("cell", { name: "SP-001" })).toHaveClass("font-mono", "tabular-nums");
    expect(screen.getByRole("columnheader", { name: "Số lượng" })).toHaveClass("text-right");
  });

  it("marks a selected row with data-selected and not otherwise", () => {
    const { rerender } = render(<Sample selected />);
    const row = () => screen.getByRole("cell", { name: "SP-001" }).closest("tr")!;
    expect(row()).toHaveAttribute("data-selected", "true");
    rerender(<Sample />);
    expect(row()).not.toHaveAttribute("data-selected");
  });

  it("marks the table compact for 32px rows", () => {
    render(<Sample compact />);
    expect(screen.getByRole("table")).toHaveAttribute("data-compact", "true");
  });

  it("wraps the table in a named, focusable scroll region (T-289 R-4, P-1)", () => {
    render(<Sample />);
    const region = screen.getByRole("region", { name: "Danh sách mẫu" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveClass("relative", "overflow-x-auto", "focus-visible:ring-2", "focus-visible:ring-ring");
    expect(region).toContainElement(screen.getByRole("table", { name: "Danh sách mẫu" }));
  });

  it("gives the region the label and leaves every other prop on the table", () => {
    render(
      <Table label="Vùng cuộn" aria-label="Bảng" data-testid="bang">
        <TBody>
          <Tr>
            <Td>1</Td>
          </Tr>
        </TBody>
      </Table>,
    );
    expect(screen.getByRole("region", { name: "Vùng cuộn" })).not.toHaveAttribute("data-testid");
    expect(screen.getByRole("table", { name: "Bảng" })).toHaveAttribute("data-testid", "bang");
  });
});

describe("Skeleton", () => {
  it("hides a block from assistive technology and pulses only when motion is safe", () => {
    const { container } = render(<Skeleton className="h-4 w-24" />);
    const block = container.firstElementChild as HTMLElement;
    expect(block).toHaveAttribute("aria-hidden", "true");
    expect(block).toHaveClass("motion-safe:animate-pulse");
    expect(block).not.toHaveClass("animate-pulse");
  });

  it("announces a row stack once as a status region with the app's wording", () => {
    const { container } = render(<SkeletonRows rows={3} />);
    expect(screen.getByRole("status", { name: "Đang tải" })).toBeInTheDocument();
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(3);
  });

  it("renders the given number of table rows and columns", () => {
    const { container } = render(
      <table>
        <tbody>
          <SkeletonTableRows rows={2} columns={4} />
        </tbody>
      </table>,
    );
    expect(container.querySelectorAll("tr")).toHaveLength(2);
    expect(container.querySelectorAll("td")).toHaveLength(8);
  });
});

describe("Alert", () => {
  it("announces an error with role alert and keeps the message text", () => {
    render(<Alert variant="error">Không tải được dữ liệu</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Không tải được dữ liệu");
  });

  it("uses role status for a success message and defaults to an error", () => {
    const { rerender } = render(<Alert variant="success">Đã lưu</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("Đã lưu");
    rerender(<Alert>Lỗi</Alert>);
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("renders the optional title and action", async () => {
    const onRetry = vi.fn();
    render(
      <Alert title="Không tải được" action={<button onClick={onRetry}>Thử lại</button>}>
        Máy chủ không phản hồi
      </Alert>,
    );
    expect(screen.getByText("Không tải được")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("hides the icon from assistive technology", () => {
    const { container } = render(<Alert>Lỗi</Alert>);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("EmptyState", () => {
  it("shows a muted 20px icon slot hidden from assistive technology, without the old oversize glyph", () => {
    const { container } = render(<EmptyState icon={<svg data-testid="i" />} title="Không có dữ liệu" />);
    const slot = container.querySelector('[aria-hidden="true"]') as HTMLElement;
    expect(slot).toContainElement(screen.getByTestId("i"));
    expect(slot).toHaveClass("size-5", "text-text-3");
    expect(slot).not.toHaveClass("text-5xl");
    expect(screen.getByText("Không có dữ liệu")).toBeInTheDocument();
  });
});

describe("Spinner", () => {
  it("is a named status and marked as essential motion", () => {
    render(<Spinner />);
    const spinner = screen.getByRole("status", { name: "Đang tải" });
    expect(spinner).toHaveAttribute("data-essential-motion");
  });
});

describe("Select", () => {
  it("draws the chevron as a hidden icon and keeps the native select accessible", () => {
    const { container } = render(
      <Select aria-label="Trạng thái" options={[{ value: "a", label: "Một" }]} value="a" />,
    );
    expect(screen.getByRole("combobox", { name: "Trạng thái" })).toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(container.textContent).not.toContain("▾");
  });
});

describe("Toggle", () => {
  it("passes its focus to the visible track so a keyboard user sees the ring", () => {
    const { container } = render(<Toggle checked={false} onChange={() => {}} label="Bật" />);
    const input = screen.getByRole("switch", { name: "Bật" });
    expect(input).toHaveClass("peer");
    expect(container.querySelector('span[aria-hidden="true"]')).toHaveClass("peer-focus-visible:ring-ring");
  });
});

describe("Menu stacking (F-164)", () => {
  it("places the panel on the menu layer, above the nav bar, not on z-20", async () => {
    render(
      <Menu trigger={(props) => <button {...props}>Thao tác</button>}>
        <MenuItem>Một</MenuItem>
      </Menu>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
    const panel = screen.getByRole("menu");
    expect(panel).toHaveClass("z-(--layer-menu)");
    expect(panel).not.toHaveClass("z-20");
  });

  it("lets a caller class on an item replace the default text colour", async () => {
    render(
      <Menu trigger={(props) => <button {...props}>Thao tác</button>}>
        <MenuItem className="text-danger">Xoá</MenuItem>
      </Menu>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
    const item = screen.getByRole("menuitem", { name: "Xoá" });
    expect(item).toHaveClass("text-danger");
    expect(item).not.toHaveClass("text-text");
  });
});

function DrawerHost({ onClose = vi.fn() }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Mở bộ lọc</button>
      {open && (
        <Drawer
          title="Bộ lọc"
          description="Chọn điều kiện"
          onClose={() => {
            onClose();
            setOpen(false);
          }}
        >
          <button>Một</button>
          <button>Hai</button>
        </Drawer>
      )}
    </>
  );
}

describe("Drawer", () => {
  it("is a named modal dialog with a described-by text, in a portal", async () => {
    const { container } = render(<DrawerHost />);
    await userEvent.click(screen.getByRole("button", { name: "Mở bộ lọc" }));
    const dialog = screen.getByRole("dialog", { name: "Bộ lọc", description: "Chọn điều kiện" });
    expect(container.contains(dialog)).toBe(false);
    expect(dialog).toHaveClass("right-0");
  });

  it("focuses the panel, traps Tab, closes on Escape and returns focus to the opener", async () => {
    const onClose = vi.fn();
    render(<DrawerHost onClose={onClose} />);
    const opener = screen.getByRole("button", { name: "Mở bộ lọc" });
    await userEvent.click(opener);
    expect(screen.getByRole("dialog")).toHaveFocus();

    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Một" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Hai" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Một" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("does not close on Escape while not dismissable", async () => {
    const onClose = vi.fn();
    render(
      <Drawer title="Đang lưu" dismissable={false} onClose={onClose}>
        <button>Một</button>
      </Drawer>,
    );
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
