/**
 * Quick-filter state: default range and client validation (BR-062, BR-063; AC-021-2, -19, -20).
 */
import { describe, it, expect } from "vitest";
import {
  defaultFilterState,
  normalizeFilters,
  PAGE_SIZE,
  toListQuery,
  validateFilters,
  type SalesInvoiceFilterState,
} from "@/features/sales-documents/filter-state";

const base: SalesInvoiceFilterState = {
  number: "",
  customer: "",
  product: "",
  from: "2026-12-16",
  to: "2026-12-26",
};

describe("defaultFilterState", () => {
  it("starts 10 days before today and ends today, both included (AC-021-2)", () => {
    expect(defaultFilterState("2026-12-26")).toEqual(base);
  });

  it("crosses a month and year boundary", () => {
    expect(defaultFilterState("2027-01-05").from).toBe("2026-12-26");
  });
});

describe("validateFilters", () => {
  it("accepts the default range", () => {
    expect(validateFilters(base)).toEqual({});
  });

  it("accepts a single day", () => {
    expect(validateFilters({ ...base, from: "2026-12-26", to: "2026-12-26" })).toEqual({});
  });

  it("rejects Từ after Đến (AC-021-19)", () => {
    expect(validateFilters({ ...base, from: "2026-12-27" }).range).toMatch(/không được sau/);
  });

  it("rejects an empty date", () => {
    expect(validateFilters({ ...base, to: "" }).range).toBeDefined();
    expect(validateFilters({ ...base, from: "" }).range).toBeDefined();
  });

  it("allows 366 days and rejects 367, both ends counted", () => {
    expect(validateFilters({ ...base, from: "2026-01-01", to: "2027-01-01" })).toEqual({}); // 366 days
    expect(validateFilters({ ...base, from: "2025-12-31", to: "2027-01-01" }).range).toMatch(/366/); // 367 days
  });

  it.each(["2614", " 2614 ", "1", "9223372036854775807"])("accepts the ID %j", (number) => {
    expect(validateFilters({ ...base, number }).number).toBeUndefined();
  });

  it.each(["26a", "-1", "0", "00", "1.5", "9223372036854775808", "99999999999999999999"])(
    "rejects the ID %j",
    (number) => {
      expect(validateFilters({ ...base, number }).number).toBeDefined();
    },
  );

  it("treats an empty ID as not applied", () => {
    expect(validateFilters({ ...base, number: "   " }).number).toBeUndefined();
  });
});

describe("normalizeFilters", () => {
  it("trims text and cuts to the server limit of 100", () => {
    const out = normalizeFilters({ ...base, number: " 7 ", customer: ` ${"a".repeat(120)} `, product: "  x " });
    expect(out.number).toBe("7");
    expect(out.customer).toBe("a".repeat(100));
    expect(out.product).toBe("x");
  });
});

describe("toListQuery", () => {
  it("builds the EP-057 query from the channel, filters, store and page", () => {
    expect(toListQuery({ channel: "c" }, { ...base, customer: "linh" }, "d1", 2)).toEqual({
      channel: "c",
      page: 2,
      pageSize: PAGE_SIZE,
      depotId: "d1",
      from: "2026-12-16",
      to: "2026-12-26",
      number: "",
      customer: "linh",
      product: "",
    });
    expect(PAGE_SIZE).toBe(50);
  });
});
