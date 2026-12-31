/**
 * DrawerFrame (ADR-037 D-2): the modal surface extracted from FilterDrawer. The existing tests of
 * SCR-030 (tests/unit/sales-documents/filter-drawer.test.tsx) prove the retail and wholesale drawer is
 * unchanged; this file tests the frame by itself, as the drawer of SCR-035 will use it.
 */
import React, { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen, waitFor, within } from "../test-utils/render";
import { DrawerFrame, type DrawerFrameProps } from "@/features/sales-documents/DrawerFrame";

function renderFrame(props: Partial<DrawerFrameProps> = {}, expanded?: boolean) {
  const onClose = vi.fn();
  const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
  const ui = (open?: boolean) => (
    <DrawerFrame
      title="Tìm kiếm"
      onClose={onClose}
      onSubmit={onSubmit}
      footer={
        <>
          <button type="submit">Lọc</button>
          <button type="button">Xóa bộ lọc</button>
        </>
      }
      {...props}
    >
      <label>
        Ô nhập
        <input />
      </label>
      {open !== undefined && (
        <div role="combobox" aria-expanded={open} aria-controls="frame-test-list" aria-label="Danh mục" tabIndex={0} />
      )}
    </DrawerFrame>
  );
  const view = renderWithProviders(ui(expanded));
  return { ...view, onClose, onSubmit, rerenderWith: (open: boolean) => view.rerender(ui(open)) };
}

const dialog = () => screen.getByRole("dialog", { name: "Tìm kiếm" });

describe("surface", () => {
  it("is a modal dialog named by its title, with the body and the footer", () => {
    renderFrame();
    const d = dialog();
    expect(within(d).getByLabelText("Ô nhập")).toBeInTheDocument();
    expect(within(d).getByRole("button", { name: "Lọc" })).toBeInTheDocument();
    expect(within(d).getByRole("button", { name: "Xóa bộ lọc" })).toBeInTheDocument();
  });

  it("has the width of the sales-invoice drawer by default", () => {
    renderFrame();
    expect(dialog()).toHaveClass("max-w-5xl", "w-full", "h-full", "right-0", "flex-col", "overflow-hidden", "rounded-l-panel");
  });

  it("takes another width class in place of the default", () => {
    renderFrame({ widthClass: "max-w-7xl" });
    expect(dialog()).toHaveClass("max-w-7xl");
    expect(dialog()).not.toHaveClass("max-w-5xl");
  });

  it("scrolls the body and keeps the footer outside the scrolling part", () => {
    renderFrame();
    const body = within(dialog()).getByLabelText("Ô nhập").closest(".overflow-y-auto");
    expect(body).not.toBeNull();
    expect(body!.contains(screen.getByRole("button", { name: "Lọc" }))).toBe(false);
  });

  it("puts the body and the footer in one form that does not use browser validation", () => {
    renderFrame();
    const form = dialog().querySelector("form")!;
    expect(form).toHaveAttribute("novalidate");
    expect(form.contains(within(dialog()).getByLabelText("Ô nhập"))).toBe(true);
    expect(form.contains(screen.getByRole("button", { name: "Lọc" }))).toBe(true);
  });
});

describe("submit", () => {
  it("submits from the footer button", async () => {
    const { onSubmit } = renderFrame();
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("submits with Enter in a field", async () => {
    const { onSubmit } = renderFrame();
    await userEvent.type(within(dialog()).getByLabelText("Ô nhập"), "abc{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("does not submit from a footer button of type button", async () => {
    const { onSubmit } = renderFrame();
    await userEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("closing", () => {
  it("closes from the close button", async () => {
    const { onClose } = renderFrame();
    await userEvent.click(within(dialog()).getByRole("button", { name: "Đóng bộ lọc" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape", async () => {
    const { onClose } = renderFrame();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("lets an open option list take the first Escape, then closes on the next", async () => {
    const { onClose, rerenderWith } = renderFrame({}, true);
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    rerenderWith(false);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes from the close button even while an option list is open", async () => {
    const { onClose } = renderFrame({}, true);
    await userEvent.click(within(dialog()).getByRole("button", { name: "Đóng bộ lọc" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("focus", () => {
  it("keeps Tab and Shift+Tab inside the panel", async () => {
    renderFrame();
    const close = within(dialog()).getByRole("button", { name: "Đóng bộ lọc" });
    const last = within(dialog()).getByRole("button", { name: "Xóa bộ lọc" });
    last.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(close);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(last);
    expect(dialog().contains(document.activeElement)).toBe(true);
  });

  it("moves in order: close button, field, then the footer buttons", async () => {
    renderFrame();
    within(dialog()).getByRole("button", { name: "Đóng bộ lọc" }).focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(within(dialog()).getByLabelText("Ô nhập"));
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Lọc" }));
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Xóa bộ lọc" }));
  });

  function Opener() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Mở bộ lọc
        </button>
        {open && (
          <DrawerFrame
            title="Tìm kiếm"
            onClose={() => setOpen(false)}
            onSubmit={(e) => e.preventDefault()}
            footer={<button type="submit">Lọc</button>}
          >
            <input aria-label="Ô nhập" />
          </DrawerFrame>
        )}
      </>
    );
  }

  it("returns focus to the control that opened it when closed with the close button", async () => {
    renderWithProviders(<Opener />);
    const opener = screen.getByRole("button", { name: "Mở bộ lọc" });
    await userEvent.click(opener);
    await userEvent.click(await screen.findByRole("button", { name: "Đóng bộ lọc" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it("returns focus to the control that opened it when closed with Escape", async () => {
    renderWithProviders(<Opener />);
    const opener = screen.getByRole("button", { name: "Mở bộ lọc" });
    await userEvent.click(opener);
    await screen.findByRole("dialog", { name: "Tìm kiếm" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
