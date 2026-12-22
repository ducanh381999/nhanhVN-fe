/**
 * F-133: shared Dialog (focus trap, Escape, focus restore) and Menu (arrow-key navigation,
 * Escape, focus restore). No backend calls.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React, { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Menu, MenuItem } from "@/components/ui/menu";

afterEach(cleanup);

function DialogHost({ onClose = vi.fn(), dismissable = true }: { onClose?: () => void; dismissable?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Mở</button>
      {open && (
        <Dialog
          title="Xác nhận"
          dismissable={dismissable}
          onClose={() => {
            onClose();
            setOpen(false);
          }}
        >
          <button>Một</button>
          <button>Hai</button>
        </Dialog>
      )}
    </>
  );
}

describe("Dialog", () => {
  it("focuses the dialog, traps Tab and Shift+Tab, closes on Escape and restores focus", async () => {
    render(<DialogHost />);
    const opener = screen.getByRole("button", { name: "Mở" });
    await userEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "Xác nhận" });
    expect(dialog).toHaveFocus();

    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Một" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Hai" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Một" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Hai" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    // Radix returns focus on the next tick, so wait for it.
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("returns focus to the menu trigger when opened from a menu item that unmounts (AC-007-19)", async () => {
    function MenuDialogHost() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Menu trigger={(props) => <button {...props}>Thao tác</button>}>
            <MenuItem onClick={() => setOpen(true)}>Ngừng</MenuItem>
          </Menu>
          {open && (
            <Dialog title="Xác nhận" onClose={() => setOpen(false)}>
              <button>Một</button>
            </Dialog>
          )}
        </>
      );
    }
    render(<MenuDialogHost />);
    const trigger = screen.getByRole("button", { name: "Thao tác" });
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole("menuitem", { name: "Ngừng" }));
    expect(await screen.findByRole("dialog", { name: "Xác nhận" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("does not close on Escape while not dismissable", async () => {
    const onClose = vi.fn();
    render(<DialogHost onClose={onClose} dismissable={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Mở" }));
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("renders in a portal, makes the page behind inert and does not close on an outside click", async () => {
    const onClose = vi.fn();
    const { container } = render(<DialogHost onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Mở" }));
    const dialog = screen.getByRole("dialog", { name: "Xác nhận" });
    expect(container.contains(dialog)).toBe(false);
    // Radix hides the top-level node that holds the page content (here the render container),
    // not each element inside it.
    expect(container).toHaveAttribute("aria-hidden", "true");
    expect(document.body.style.pointerEvents).toBe("none");

    // Body has pointer-events: none under the modal; a real outside click lands on the overlay.
    const overlay = document.querySelector('[data-slot="dialog-overlay"]');
    expect(overlay).toBeInstanceOf(HTMLElement);
    await userEvent.click(overlay as HTMLElement);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("links the optional description with aria-describedby", async () => {
    render(
      <Dialog title="Xóa" description="Không thể hoàn tác." onClose={vi.fn()}>
        <button>OK</button>
      </Dialog>,
    );
    expect(screen.getByRole("dialog", { name: "Xóa", description: "Không thể hoàn tác." })).toBeInTheDocument();
  });
});

function MenuHost({ onThird = vi.fn() }: { onThird?: () => void }) {
  return (
    <Menu trigger={(props) => <button {...props}>Thao tác</button>}>
      <MenuItem>Một</MenuItem>
      <MenuItem disabled>Hai</MenuItem>
      <MenuItem onClick={onThird}>Ba</MenuItem>
    </Menu>
  );
}

describe("Menu", () => {
  it("opens with ArrowDown, focuses the first enabled item and skips disabled ones", async () => {
    render(<MenuHost />);
    const trigger = screen.getByRole("button", { name: "Thao tác" });
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Một" })).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Ba" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Một" })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Ba" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("menuitem", { name: "Một" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("menuitem", { name: "Ba" })).toHaveFocus();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    render(<MenuHost />);
    const trigger = screen.getByRole("button", { name: "Thao tác" });
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("activates an item with Enter, closes and returns focus to the trigger", async () => {
    const onThird = vi.fn();
    render(<MenuHost onThird={onThird} />);
    const trigger = screen.getByRole("button", { name: "Thao tác" });
    await userEvent.click(trigger);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onThird).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("renders the panel in a portal outside the opener's container", async () => {
    const { container } = render(<MenuHost />);
    await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
    expect(container.contains(screen.getByRole("menu"))).toBe(false);
  });

  it("moves between link items (role=menuitem) and Radix items with the arrow keys", async () => {
    render(
      <Menu trigger={(props) => <button {...props}>Thao tác</button>}>
        <a href="/sua" role="menuitem" tabIndex={-1}>Sửa</a>
        <MenuItem>Xóa</MenuItem>
      </Menu>,
    );
    const trigger = screen.getByRole("button", { name: "Thao tác" });
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Sửa" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Xóa" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Sửa" })).toHaveFocus();
  });

  it("closes on Tab", async () => {
    render(<MenuHost />);
    await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
    await userEvent.tab();
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
