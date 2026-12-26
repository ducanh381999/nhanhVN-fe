/**
 * Display formatting of the sales-document screens (ADR-030 D-6; AC-021-6, -7, -10, -15).
 */
import { describe, it, expect } from "vitest";
import {
  formatAmount,
  formatBusinessDate,
  formatDayMonthTime,
  formatDiscountPercent,
} from "@/features/sales-documents/format";

describe("formatAmount", () => {
  it("groups thousands with dots and shows no currency sign", () => {
    expect(formatAmount(7333000)).toBe("7.333.000");
    expect(formatAmount(58107)).toBe("58.107");
    expect(formatAmount(0)).toBe("0");
  });

  it("accepts the digit-string form of an int64", () => {
    expect(formatAmount("2813000")).toBe("2.813.000");
  });
});

describe("formatDiscountPercent", () => {
  it.each([
    [1.57, "1,57%"],
    [14.76, "14,76%"],
    [0.71, "0,71%"],
    [10, "10%"],
  ])("%s -> %s", (value, text) => {
    expect(formatDiscountPercent(value)).toBe(text);
  });
});

describe("formatDayMonthTime", () => {
  it("shows Vietnam time as dd/MM HH:mm", () => {
    expect(formatDayMonthTime("2026-12-25T10:27:00.000Z")).toBe("25/12 17:27");
  });

  it("moves to the next day after 17:00 UTC and shows midnight as 00:00", () => {
    expect(formatDayMonthTime("2026-12-25T17:00:00.000Z")).toBe("26/12 00:00");
  });
});

describe("formatBusinessDate", () => {
  it("turns YYYY-MM-DD into dd/MM/yyyy", () => {
    expect(formatBusinessDate("2026-12-16")).toBe("16/12/2026");
  });
});
