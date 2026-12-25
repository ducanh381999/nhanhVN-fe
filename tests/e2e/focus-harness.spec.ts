import { expect, test, type Page } from "@playwright/test";
import { expectVisibleFocus } from "./support/focus";

/**
 * Self-check of `expectVisibleFocus` (OBS-4, T-289 R-5). Each case builds a page with
 * `page.setContent`, so no app route is involved. The helper must report a stop whose look does
 * not change with focus, even when it has a resting box-shadow, and must pass a real indicator.
 *
 * The suite still runs through the shared global-setup, so it needs the same stack and
 * credentials as the other specs; without them the run is Blocked, not passed.
 */

/** The message of the error `expectVisibleFocus` throws, or null when it passes. */
async function failureOf(page: Page, maxStops: number): Promise<string | null> {
  return expectVisibleFocus(page, maxStops).then(
    () => null,
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
}

const RESTING_SHADOW = "0 1px 2px rgb(0 0 0 / 0.4)";

test.describe("expectVisibleFocus self-check", () => {
  test("reports a button that has a resting box-shadow and no focus ring", async ({ page }) => {
    await page.setContent(
      `<style>button{border:1px solid gray;outline:none;box-shadow:${RESTING_SHADOW}}</style>
       <button>Lưu</button>`,
    );
    const message = await failureOf(page, 2);
    expect(message, "the helper must fail for a stop that only has a resting shadow").not.toBeNull();
    expect(message).toContain("Lưu");
  });

  test("passes a button whose focus ring changes the box-shadow", async ({ page }) => {
    await page.setContent(
      `<style>
         button{border:1px solid gray;outline:none;box-shadow:${RESTING_SHADOW}}
         button:focus-visible{box-shadow:0 0 0 2px blue,${RESTING_SHADOW}}
       </style>
       <button>Lưu</button>`,
    );
    expect(await failureOf(page, 2)).toBeNull();
  });

  test("passes a button with the browser's own focus outline", async ({ page }) => {
    await page.setContent(`<button>Lưu</button>`);
    expect(await failureOf(page, 2)).toBeNull();
  });

  test("passes a button whose only change is a border colour that is still transitioning", async ({ page }) => {
    await page.setContent(
      `<style>
         button{border:2px solid gray;outline:none;transition:border-color 2s}
         button:focus-visible{border-color:blue}
       </style>
       <button>Lưu</button>`,
    );
    expect(await failureOf(page, 2)).toBeNull();
  });

  test("names only the stops that fail, in the middle of a walk", async ({ page }) => {
    await page.setContent(
      `<style>
         button{border:1px solid gray;outline:none;box-shadow:${RESTING_SHADOW}}
         button.ring:focus-visible{box-shadow:0 0 0 2px blue,${RESTING_SHADOW}}
       </style>
       <button>Một</button>
       <button class="ring">Hai</button>
       <button>Ba</button>`,
    );
    const message = await failureOf(page, 3);
    expect(message).not.toBeNull();
    expect(message).toContain("Một");
    expect(message).toContain("Ba");
    expect(message).not.toContain("Hai");
  });

  test("leaves focus on the last stop after the walk", async ({ page }) => {
    await page.setContent(
      `<style>button{outline:none}button:focus-visible{box-shadow:0 0 0 2px blue}</style>
       <button>Một</button>
       <button>Hai</button>`,
    );
    expect(await failureOf(page, 2)).toBeNull();
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("Hai");
  });
});
