import { expect, type Locator, type Page } from "@playwright/test";

/** Call before navigating: the page then sees prefers-reduced-motion: reduce. */
export async function withReducedMotion(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: "reduce" });
}

/**
 * The element and everything inside it must have no running animation and no transition
 * time while reduced motion is on.
 */
export async function expectNoMotion(root: Locator, label: string): Promise<void> {
  const moving = await root.evaluate((el) => {
    const zero = (v: string) => v.split(",").every((t) => parseFloat(t) === 0);
    return [el, ...Array.from(el.querySelectorAll("*"))]
      .filter((n) => {
        const s = getComputedStyle(n);
        const animates = s.animationName !== "none" && !zero(s.animationDuration);
        const transitions = !zero(s.transitionDuration);
        return animates || transitions;
      })
      .map((n) => `${n.tagName.toLowerCase()}[${n.getAttribute("data-slot") ?? n.className}]`);
  });
  expect(moving, `${label}: elements with animation or transition under reduced motion`).toEqual([]);
}
