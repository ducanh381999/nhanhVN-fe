/**
 * SCR-025 client validation and body mapping (categories-api.md v1 CategoryWriteFields;
 * AC-019-12..22). Boundaries: exact limit passes, limit + 1 fails.
 */
import { describe, it, expect } from "vitest";
import {
  CONTENT_MAX,
  normalizeTags,
  toFormValues,
  toWriteBody,
  validateCategory,
  type CategoryFormValues,
} from "@/features/category-form/validation";

const valid = (over: Partial<CategoryFormValues> = {}): CategoryFormValues => ({
  ...toFormValues(),
  name: "Nước hoa",
  code: "NH",
  ...over,
});

const rep = (n: number, ch = "a") => ch.repeat(n);

describe("toFormValues defaults (AC-019-10, AC-019-12)", () => {
  it("creates active, not on home, root, empty", () => {
    expect(toFormValues()).toMatchObject({
      status: "active",
      showOnHome: false,
      parentId: null,
      displayOrder: "",
      tags: [],
      imageFileId: null,
      iconFileId: null,
      contentHtml: "",
    });
  });
});

describe("validateCategory", () => {
  it("accepts a minimal valid category", () => {
    expect(validateCategory(valid())).toEqual({});
  });

  it.each([
    ["empty name", "", "name"],
    ["spaces-only name", "    ", "name"],
    ["201-char name", rep(201), "name"],
  ])("rejects %s", (_n, name, key) => {
    expect(validateCategory(valid({ name }))[key]).toBeTruthy();
  });

  it("accepts a 200-char name and trims before counting", () => {
    expect(validateCategory(valid({ name: rep(200) })).name).toBeUndefined();
    expect(validateCategory(valid({ name: ` ${rep(200)} ` })).name).toBeUndefined();
  });

  it.each([
    ["empty code", "", true],
    ["spaces-only code", "  ", true],
    ["51-char code", rep(51), true],
    ["50-char code", rep(50), false],
    ["code with any characters", "A b/ü#1", false],
  ])("code: %s", (_n, code, bad) => {
    expect(Boolean(validateCategory(valid({ code })).code)).toBe(bad);
  });

  it.each([
    ["", false],
    ["  ", false],
    ["0", false],
    ["9999", false],
    ["10000", true],
    ["-1", true],
    ["1.5", true],
    ["abc", true],
    ["12a", true],
  ])("Thứ tự %j → invalid=%s", (displayOrder, bad) => {
    expect(Boolean(validateCategory(valid({ displayOrder })).displayOrder)).toBe(bad);
  });

  it.each([
    ["description", 500],
    ["metaTitle", 255],
    ["metaDescription", 500],
    ["metaKeywords", 255],
  ] as const)("%s allows %i and rejects one more", (key, max) => {
    expect(validateCategory(valid({ [key]: rep(max) }))[key]).toBeUndefined();
    expect(validateCategory(valid({ [key]: rep(max + 1) }))[key]).toBeTruthy();
  });

  it("tags: 20 pass, 21 fail, 51-char tag fails, duplicates do not count", () => {
    const tags = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`);
    expect(validateCategory(valid({ tags: tags(20) })).tags).toBeUndefined();
    expect(validateCategory(valid({ tags: tags(21) })).tags).toBeTruthy();
    expect(validateCategory(valid({ tags: [...tags(20), "T0", " t1 "] })).tags).toBeUndefined();
    expect(validateCategory(valid({ tags: [rep(50)] })).tags).toBeUndefined();
    expect(validateCategory(valid({ tags: [rep(51)] })).tags).toBeTruthy();
  });

  it("editor content: 100000 passes, 100001 fails", () => {
    expect(validateCategory(valid({ contentHtml: rep(CONTENT_MAX) })).contentHtml).toBeUndefined();
    expect(validateCategory(valid({ contentHtml: rep(CONTENT_MAX + 1) })).contentHtml).toBeTruthy();
  });
});

describe("normalizeTags (AC-019-20)", () => {
  it("trims, drops empties, de-duplicates ignoring case keeping the first spelling", () => {
    expect(normalizeTags([" Sale ", "sale", "", "  ", "New", "NEW", "Hot"])).toEqual(["Sale", "New", "Hot"]);
  });
});

describe("toWriteBody", () => {
  it("sends trimmed values, null for empty optionals and the final file ids", () => {
    const body = toWriteBody(
      valid({
        name: "  Nước hoa  ",
        code: " NH ",
        displayOrder: " 7 ",
        description: "  ",
        tags: [" a ", "A"],
        imageFileId: "img-1",
        contentHtml: "<p>x</p>",
        showOnHome: true,
        parentId: "p1",
        status: "inactive",
      }),
    );
    expect(body).toEqual({
      name: "Nước hoa",
      code: "NH",
      parentId: "p1",
      status: "inactive",
      showOnHome: true,
      displayOrder: 7,
      description: null,
      tags: ["a"],
      metaTitle: null,
      metaDescription: null,
      metaKeywords: null,
      imageFileId: "img-1",
      iconFileId: null,
      contentHtml: "<p>x</p>",
    });
  });

  it("empty or blank editor content becomes null; empty Thứ tự becomes null; 0 stays 0", () => {
    expect(toWriteBody(valid({ contentHtml: "" })).contentHtml).toBeNull();
    expect(toWriteBody(valid({ contentHtml: "  " })).contentHtml).toBeNull();
    expect(toWriteBody(valid({ displayOrder: "" })).displayOrder).toBeNull();
    expect(toWriteBody(valid({ displayOrder: "0" })).displayOrder).toBe(0);
  });
});
