/**
 * T-291 S-2 (O-39, F-204, AC-007-28): a focused menu item shows a drawn ring, not only a
 * background change. The shared item class holds `focus-visible:ring-2 focus-visible:ring-inset
 * focus-visible:ring-ring`; it reaches a `MenuItem` and a link that uses `MENU_ITEM_CLASS`.
 * jsdom does not paint, so these tests check the class contract only; the drawn ring in a browser
 * is asserted by the supplier module spec (T-268).
 */
import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { Menu, MenuItem, MENU_ITEM_CLASS } from "@/components/ui/menu";

afterEach(cleanup);

const RING = ["focus-visible:ring-2", "focus-visible:ring-inset", "focus-visible:ring-ring"];

const tokens = (classes: string) => classes.split(/\s+/).filter(Boolean);

async function openMenu(): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
}

describe("menu item focus ring", () => {
  it("is on a MenuItem, next to the background highlight", async () => {
    render(
      <Menu trigger={(props) => <button {...props}>Thao tác</button>}>
        <MenuItem>Một</MenuItem>
      </Menu>,
    );
    await openMenu();
    const item = screen.getByRole("menuitem", { name: "Một" });
    expect(item).toHaveClass(...RING, "focus-visible:bg-surface-raised", "focus-visible:outline-none");
  });

  it("is on a link that uses MENU_ITEM_CLASS", async () => {
    render(
      <Menu trigger={(props) => <button {...props}>Thao tác</button>}>
        <a href="/sua" role="menuitem" tabIndex={-1} className={MENU_ITEM_CLASS}>
          Sửa
        </a>
      </Menu>,
    );
    await openMenu();
    const link = screen.getByRole("menuitem", { name: "Sửa" });
    expect(link).toHaveClass(...RING, "focus-visible:bg-surface-raised", "focus-visible:outline-none");
  });

  it("is in the exported class string itself", () => {
    expect(tokens(MENU_ITEM_CLASS)).toEqual(expect.arrayContaining(RING));
  });

  it("stays on an item that passes its own class, such as the danger item of the customer panel", async () => {
    render(
      <Menu trigger={(props) => <button {...props}>Thao tác</button>}>
        <MenuItem className="text-danger">Xóa</MenuItem>
      </Menu>,
    );
    await openMenu();
    const item = screen.getByRole("menuitem", { name: "Xóa" });
    expect(item).toHaveClass(...RING, "text-danger");
  });
});
