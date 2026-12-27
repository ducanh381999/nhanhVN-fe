/**
 * AC-021-113 / NFR-021-1 / ADR-030 D-1: no channel wording or channel import inside the generic module.
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { RETAIL_CHANNEL, RETAIL_POS_CHANNEL } from "@/features/retail-sales/retail-channel";

// Vitest runs from the nhanhVN-fe root (package.json "test": "vitest run").
const ROOT = resolve(process.cwd(), "src/features/sales-documents");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? sourceFiles(full) : [full];
  });
}

describe("sales-documents channel guard", () => {
  const files = sourceFiles(ROOT);

  it("finds the module files", () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files.map((f) => [f.slice(ROOT.length + 1), f]))(
    "%s has no retail wording and imports no channel module",
    (_name, file) => {
      // NFC first: a decomposed "lẻ" must not slip past the pattern (F-234).
      const text = readFileSync(file, "utf8").normalize("NFC");
      expect(text).not.toMatch(/bán lẻ/i);
      expect(text).not.toMatch(/lẻ/i);
      expect(text).not.toMatch(/retail/i);
      expect(text).not.toMatch(/features\/retail-sales/);
      expect(text).not.toMatch(/\/sales\/stores/);
      // The second channel (REQ-022, AC-022-31): no wording, channel literal or import of it either.
      // The field name `wholesalePrice` stays allowed: it is a contract field, not a channel test.
      expect(text).not.toMatch(/bán sỉ/i);
      expect(text).not.toMatch(/["'`]wholesale["'`]/);
      expect(text).not.toMatch(/features\/wholesale-sales/);
      // A price read by name instead of through the setting's `priceField`.
      expect(text).not.toMatch(/\.sellPrice\b/);
    },
  );

  it("keeps the retail words in the retail setting", () => {
    expect(RETAIL_CHANNEL.labels.title).toBe("Bán lẻ");
    expect(RETAIL_CHANNEL.channel).toBe("retail");
    expect(RETAIL_CHANNEL.routeBase).toBe("/sales/stores/retail");
  });

  it("states channel, price field and customer type once: the create screen's view is built from the setting", () => {
    expect(RETAIL_POS_CHANNEL).toEqual({
      channel: RETAIL_CHANNEL.channel,
      priceField: RETAIL_CHANNEL.priceField,
      customerType: "retail",
      labels: RETAIL_CHANNEL.pos,
    });
  });
});
