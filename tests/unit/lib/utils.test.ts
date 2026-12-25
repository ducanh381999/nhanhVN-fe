import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("joins class names and skips falsy values", () => {
    expect(cn("a", false, undefined, null, "b")).toBe("a b");
  });

  it("supports conditional object and array inputs", () => {
    expect(cn(["a", { b: true, c: false }])).toBe("a b");
  });

  it("lets the last conflicting Tailwind utility win", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("lets a standard radius replace the custom radius token", () => {
    expect(cn("rounded-control", "rounded-full")).toBe("rounded-full");
  });

  it("lets a standard height replace the custom row height token", () => {
    expect(cn("h-row", "h-8")).toBe("h-8");
  });

  it("lets the last custom shadow token win", () => {
    expect(cn("shadow-float", "shadow-modal")).toBe("shadow-modal");
  });

  it("does not read a shadow token as a colour", () => {
    expect(cn("shadow-float", "text-danger")).toBe("shadow-float text-danger");
  });

  it("returns an empty string with no input", () => {
    expect(cn()).toBe("");
  });
});
