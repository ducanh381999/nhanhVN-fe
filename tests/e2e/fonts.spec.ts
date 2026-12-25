import { expect, test, type Page } from "@playwright/test";

/**
 * T-253 / technical-design 23.5 part 2: the Vietnamese coverage check of IBM Plex (ADR-027 D-1),
 * plus a computed-style check that the tokens in globals.css reach the page.
 *
 * Method: a glyph missing from Plex falls back per glyph to the next font in the list. The same
 * sample is measured set in `<Plex>, "Courier New"` and in `<Plex>, Arial`; when Plex has every
 * glyph the two widths are equal, when one is missing the widths differ (a monospace and a
 * proportional fallback). The check also asserts the face is loaded in document.fonts.
 *
 * /login is public, so the run starts without the stored login.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const SAMPLE = "Ă ă Â â Đ đ Ê ê Ô ô Ơ ơ Ư ư Ạ ặ ệ ợ ữ ỹ";
const GLYPHS = Array.from(SAMPLE).filter((c) => c.trim() !== "");

const FACES = [
  { variable: "--font-plex-sans", label: "IBM Plex Sans", weights: [400, 500, 600] },
  { variable: "--font-plex-mono", label: "IBM Plex Mono", weights: [400, 500] },
] as const;

/** Family list next/font wrote into the variable on <html>, for example `'__Plex_a1b2c3'`. */
async function familyOf(page: Page, variable: string): Promise<string> {
  const family = await page.evaluate(
    (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(),
    variable,
  );
  expect(family, `${variable} must be set on <html> by src/app/layout.tsx`).not.toBe("");
  return family;
}

/** Width of `text` set in `font` at 32px, no wrapping. */
async function measure(page: Page, font: string, text: string): Promise<number> {
  return page.evaluate(
    ({ font, text }) => {
      const span = document.createElement("span");
      span.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${font};letter-spacing:0`;
      span.textContent = text;
      document.body.appendChild(span);
      const width = span.getBoundingClientRect().width;
      span.remove();
      return width;
    },
    { font, text },
  );
}

test.describe("IBM Plex Vietnamese coverage (ADR-027 D-1)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
  });

  for (const face of FACES) {
    for (const weight of face.weights) {
      test(`${face.label} ${weight}: face loaded and every sample glyph comes from Plex`, async ({ page }) => {
        const family = await familyOf(page, face.variable);

        // Force the face to load, then require it to be reported as loaded.
        await page.evaluate(
          async ({ family, weight, sample }) => {
            await document.fonts.load(`${weight} 32px ${family}`, sample);
          },
          { family, weight, sample: SAMPLE },
        );
        const loaded = await page.evaluate(
          ({ family, weight }) => {
            const name = family.split(",")[0].replace(/["']/g, "").trim();
            return Array.from(document.fonts).some(
              (f) => f.status === "loaded" && f.family.replace(/["']/g, "").trim() === name && f.weight === String(weight),
            );
          },
          { family, weight },
        );
        expect(loaded, `${face.label} ${weight} is not loaded in document.fonts`).toBe(true);

        // Whole sample, then each glyph on its own so a failure names the glyph.
        const mismatches: string[] = [];
        for (const text of [SAMPLE, ...GLYPHS]) {
          const withCourier = await measure(page, `${weight} 32px ${family}, "Courier New"`, text);
          const withArial = await measure(page, `${weight} 32px ${family}, Arial`, text);
          if (Math.abs(withCourier - withArial) > 0.01) {
            mismatches.push(`${text === SAMPLE ? "(whole sample)" : text}: ${withCourier} vs ${withArial}`);
          }
        }
        expect(mismatches, `glyphs that fell back out of ${face.label} ${weight}`).toEqual([]);
      });
    }
  }

  test("the method is sensitive: without Plex the same sample measures differently in the two fallbacks", async ({ page }) => {
    // A family that does not exist stands for "Plex lacks the glyphs": every glyph falls back.
    const missing = "NoSuchFontForT253";
    for (const weight of [400, 500]) {
      const withCourier = await measure(page, `${weight} 32px ${missing}, "Courier New"`, SAMPLE);
      const withArial = await measure(page, `${weight} 32px ${missing}, Arial`, SAMPLE);
      expect(Math.abs(withCourier - withArial), `weight ${weight}: widths must differ`).toBeGreaterThan(1);
    }
    // And one glyph alone differs too, so a single missing glyph would be caught.
    const one = Array.from(GLYPHS)[0];
    const c = await measure(page, `400 32px ${missing}, "Courier New"`, one);
    const a = await measure(page, `400 32px ${missing}, Arial`, one);
    expect(Math.abs(c - a)).toBeGreaterThan(1);
  });

  test("the tokens of globals.css reach the page (computed style)", async ({ page }) => {
    const sans = (await familyOf(page, "--font-plex-sans")).split(",")[0].trim();
    const computed = await page.evaluate(() => {
      const body = getComputedStyle(document.body);
      const root = getComputedStyle(document.documentElement);
      return {
        fontFamily: body.fontFamily,
        background: body.backgroundColor,
        color: body.color,
        accent: root.getPropertyValue("--accent").trim(),
        ring: root.getPropertyValue("--ring").trim(),
        lang: document.documentElement.lang,
      };
    });
    expect(computed.fontFamily).toContain(sans.replace(/["']/g, ""));
    expect(computed.background).toBe("rgb(246, 246, 247)");
    expect(computed.color).toBe("rgb(24, 24, 27)");
    expect(computed.accent).toBe("#0f766e");
    expect(computed.ring).toBe("#0f766e");
    expect(computed.lang).toBe("vi");
  });

  test("specimen for the PO look review (every weight, the Vietnamese sample)", async ({ page }, testInfo) => {
    const sans = await familyOf(page, "--font-plex-sans");
    const mono = await familyOf(page, "--font-plex-mono");
    await page.evaluate(
      async ({ sans, mono, sample }) => {
        const rows: Array<[string, number, string]> = [
          [sans, 400, "IBM Plex Sans 400"],
          [sans, 500, "IBM Plex Sans 500"],
          [sans, 600, "IBM Plex Sans 600"],
          [mono, 400, "IBM Plex Mono 400"],
          [mono, 500, "IBM Plex Mono 500"],
        ];
        await Promise.all(rows.map(([f, w]) => document.fonts.load(`${w} 24px ${f}`, sample)));
        const box = document.createElement("div");
        box.id = "font-specimen";
        box.style.cssText = "position:fixed;inset:0;z-index:9999;background:#fff;padding:24px;color:#18181b";
        for (const [family, weight, label] of rows) {
          const row = document.createElement("div");
          row.style.cssText = `font:${weight} 24px/40px ${family};`;
          row.textContent = `${label}: ${sample}  0123456789  1.604.250 ₫`;
          box.appendChild(row);
        }
        document.body.appendChild(box);
      },
      { sans, mono, sample: SAMPLE },
    );
    await testInfo.attach("fonts-specimen.png", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });
});
