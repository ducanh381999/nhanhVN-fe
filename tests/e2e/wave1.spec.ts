import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { expectNoHorizontalScroll } from "./support/layout";
import { expectNoMotion, withReducedMotion } from "./support/motion";

/**
 * Wave 1 browser checks (AC-007-19 dialog, AC-007-20 menu, AC-007-21 tooltip) plus the
 * cross-cutting checks later modules reuse. Every check runs on the supplier list
 * (/products/suppliers): it has a row-action menu and a modal confirm dialog ("Ngừng giao
 * dịch"). The tooltip case uses the top bar, which shows a tooltip only when the depot
 * list fails, so that case forces EP-012 to fail.
 */
const SUPPLIERS = "/products/suppliers";
const ROW_MENU_TRIGGER = /^Thao tác /;
const DEACTIVATE = "Ngừng giao dịch";

async function openSuppliers(page: Page): Promise<void> {
  await page.goto(SUPPLIERS);
  await expect(
    page.getByRole("table", { name: "Danh sách nhà cung cấp" }),
    "Blocked: supplier list not shown (stack down, or no supplier data in the test stack)",
  ).toBeVisible();
}

/** Finds a row whose menu offers "Ngừng giao dịch" (an active supplier) without clicking it. */
async function findActiveRowTrigger(page: Page): Promise<Locator> {
  const triggers = page.getByRole("button", { name: ROW_MENU_TRIGGER });
  // The table header renders before the rows load: wait for the first row trigger.
  await expect(
    triggers.first(),
    "Blocked: no supplier rows rendered in the test stack",
  ).toBeVisible();
  const count = await triggers.count();
  const menu = page.getByRole("menu");
  for (let i = 0; i < count; i++) {
    const trigger = triggers.nth(i);
    await trigger.click();
    // Count only once the menu is open and its items are rendered.
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem").first()).toBeVisible();
    const offered = await menu.getByRole("menuitem", { name: DEACTIVATE }).count();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    if (offered > 0) return trigger;
  }
  throw new Error("Blocked: no active supplier in the test stack, so no dialog can be opened.");
}

/** Opens the row menu from the keyboard and activates "Ngừng giao dịch" to open the dialog. */
async function openDeactivateDialog(page: Page, trigger: Locator): Promise<Locator> {
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  const item = page.getByRole("menuitem", { name: DEACTIVATE });
  // Wait until the item is rendered, visible and stable before focusing it (cold-start race).
  await expect(item).toBeVisible();
  await expect(item).toBeEnabled();
  await item.focus();
  await expect(item).toBeFocused();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: DEACTIVATE });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function focusIsInside(page: Page, container: Locator): Promise<boolean> {
  return container.evaluate((el) => el.contains(document.activeElement));
}

test.describe("dialog (AC-007-19)", () => {
  test("traps focus, locks background scroll, closes on Escape and returns focus", async ({ page }) => {
    await openSuppliers(page);
    const trigger = await findActiveRowTrigger(page);
    const dialog = await openDeactivateDialog(page, trigger);

    expect(await focusIsInside(page, dialog), "focus moves into the dialog on open").toBe(true);

    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      expect(await focusIsInside(page, dialog), `focus inside after Tab #${i + 1}`).toBe(true);
    }
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Shift+Tab");
      expect(await focusIsInside(page, dialog), `focus inside after Shift+Tab #${i + 1}`).toBe(true);
    }

    const bodyOverflow = await page.evaluate(() => getComputedStyle(document.body).overflow);
    expect(bodyOverflow, "background scroll is locked while the dialog is open").toBe("hidden");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger, "focus returns to the control that opened the dialog").toBeFocused();
    const overflowAfter = await page.evaluate(() => getComputedStyle(document.body).overflow);
    expect(overflowAfter, "background scroll is released after close").not.toBe("hidden");
  });
});

test.describe("row-action menu (AC-007-20)", () => {
  test("arrow keys move between items and Escape closes it and returns focus", async ({ page }) => {
    await openSuppliers(page);
    const trigger = page.getByRole("button", { name: ROW_MENU_TRIGGER }).first();
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();

    const items = menu.getByRole("menuitem");
    expect(await items.count(), "the menu has at least two items").toBeGreaterThanOrEqual(2);
    await expect(items.first(), "opening with the keyboard focuses the first item").toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(items.first()).toBeFocused();
    await page.keyboard.press("End");
    await expect(items.last()).toBeFocused();
    await page.keyboard.press("Home");
    await expect(items.first()).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("Enter on an item runs it (opens the confirm dialog)", async ({ page }) => {
    await openSuppliers(page);
    const trigger = await findActiveRowTrigger(page);
    const dialog = await openDeactivateDialog(page, trigger);
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  for (const viewport of [
    { name: "bottom edge, 1280x480", width: 1280, height: 480 },
    { name: "right edge, 360x640", width: 360, height: 640 },
  ]) {
    test(`stays inside the viewport near the ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openSuppliers(page);
      // The last row sits at the bottom of the list and its trigger in the last (right) column.
      const trigger = page.getByRole("button", { name: ROW_MENU_TRIGGER }).last();
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();
      const menu = page.getByRole("menu");
      await expect(menu).toBeVisible();
      const box = await menu.boundingBox();
      expect(box, "menu has a layout box").not.toBeNull();
      const { x, y, width, height } = box!;
      expect(x, "left edge").toBeGreaterThanOrEqual(0);
      expect(y, "top edge").toBeGreaterThanOrEqual(0);
      expect(x + width, "right edge").toBeLessThanOrEqual(viewport.width);
      expect(y + height, "bottom edge").toBeLessThanOrEqual(viewport.height);
    });
  }
});

test.describe("tooltip (AC-007-21)", () => {
  test("opens on hover and on focus, links aria-describedby, closes on Escape", async ({ page }) => {
    // The top bar wraps the store selector in a Tooltip only when the depot list fails.
    await page.route("**/api/v1/depots*", (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: "{}" }),
    );
    await openSuppliers(page);

    const trigger = page.locator('[data-slot="tooltip-trigger"]');
    await expect(trigger, "Blocked: depot error state did not render the tooltip trigger").toBeVisible();
    const tip = page.locator('[data-slot="tooltip-content"]');

    // Hover
    await trigger.hover();
    await expect(tip).toBeVisible();
    await expect(tip).toHaveText("Không tải được danh sách cửa hàng");
    await page.mouse.move(0, 0);
    await expect(tip).toBeHidden();

    // Focus
    await page.getByLabel("Chọn cửa hàng").focus();
    await expect(tip).toBeVisible();
    const describedBy = await trigger.getAttribute("aria-describedby");
    expect(describedBy, "trigger has aria-describedby while the tooltip is open").toBeTruthy();
    await expect(page.locator(`[id="${describedBy}"]`)).toHaveText("Không tải được danh sách cửa hàng");

    // Escape
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
  });
});

test.describe("cross-cutting checks on the supplier list", () => {
  test("no axe violations (WCAG 2.2 AA)", async ({ page }) => {
    await openSuppliers(page);
    await expectNoAxeViolations(page, SUPPLIERS);
  });

  test("no axe violations with the menu open", async ({ page }) => {
    await openSuppliers(page);
    await page.getByRole("button", { name: ROW_MENU_TRIGGER }).first().click();
    await expect(page.getByRole("menu")).toBeVisible();
    await expectNoAxeViolations(page, `${SUPPLIERS} with the menu open`);
  });

  test("no axe violations with the dialog open", async ({ page }) => {
    await openSuppliers(page);
    const trigger = await findActiveRowTrigger(page);
    await openDeactivateDialog(page, trigger);
    await expectNoAxeViolations(page, `${SUPPLIERS} with the dialog open`);
  });

  test("no horizontal page scroll at 360, 768 and 1280", async ({ page }) => {
    await openSuppliers(page);
    await expectNoHorizontalScroll(page);
  });

  test("every Tab stop shows a visible focus indicator", async ({ page }) => {
    await openSuppliers(page);
    await expectVisibleFocus(page);
  });

  test("no animation or transition in the open dialog and menu under reduced motion", async ({ page }) => {
    await withReducedMotion(page);
    await openSuppliers(page);

    await page.getByRole("button", { name: ROW_MENU_TRIGGER }).first().click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await expectNoMotion(menu, "menu");
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();

    const trigger = await findActiveRowTrigger(page);
    const dialog = await openDeactivateDialog(page, trigger);
    await expectNoMotion(dialog, "dialog");
    await expectNoMotion(page.locator('[data-slot="dialog-overlay"]'), "dialog overlay");
  });
});
