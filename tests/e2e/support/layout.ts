import { expect, type Page } from "@playwright/test";

export const SCROLL_CHECK_WIDTHS = [360, 768, 1280] as const;

/**
 * The page itself must not scroll sideways at 360, 768 and 1280 px (wide tables scroll
 * inside their own container). Leaves the viewport at the last width; reset it if needed.
 */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  for (const width of SCROLL_CHECK_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(
        () =>
          page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        { message: `horizontal overflow (px) at width ${width}` },
      )
      .toBeLessThanOrEqual(0);
  }
}
