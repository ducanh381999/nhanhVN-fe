import { expect, type Page } from "@playwright/test";

/**
 * Walks the page with Tab and requires every focused element to show a focus indicator:
 * a computed outline or a box-shadow that is not "none".
 */
export async function expectVisibleFocus(page: Page, maxStops = 25): Promise<void> {
  const failures: string[] = [];
  for (let i = 0; i < maxStops; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const outline = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
      const shadow = s.boxShadow !== "none";
      const label = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${(
        el.getAttribute("aria-label") ??
        el.textContent ??
        ""
      )
        .trim()
        .slice(0, 40)}"`;
      return { visible: outline || shadow, label };
    });
    if (stop && !stop.visible) failures.push(stop.label);
  }
  expect(failures, "elements reached by Tab with no visible focus indicator").toEqual([]);
}
