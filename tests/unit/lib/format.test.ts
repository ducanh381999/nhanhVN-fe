import { describe, it, expect } from "vitest";
import { formatVnd, formatQty, formatPercent, formatSignedPercent, formatCompactVnd } from "@/lib/format/number";
import { businessToday, addDays, formatDayMonth } from "@/lib/format/date";

describe("formatVnd", () => {
  it("formats integer VND (ADR-016: money as integer)", () => {
    const result = formatVnd(50000000);
    expect(result).toContain("50");
    expect(result).toContain("000");
  });

  it("formats zero as 0₫ or similar", () => {
    const result = formatVnd(0);
    expect(result).toMatch(/0/);
  });

  it("handles negative values", () => {
    const result = formatVnd(-10000);
    expect(result).toContain("-");
  });
});

describe("formatQty", () => {
  it("formats positive integer", () => {
    expect(formatQty(100)).toBe("100");
  });

  it("formats zero", () => {
    expect(formatQty(0)).toBe("0");
  });

  it("formats negative (returned stock)", () => {
    const result = formatQty(-3);
    expect(result).toContain("-3");
  });
});

describe("formatPercent", () => {
  it("formats percentage with one decimal", () => {
    const result = formatPercent(30.0);
    expect(result).toMatch(/30/);
  });

  it("formats zero percent", () => {
    const result = formatPercent(0);
    expect(result).toMatch(/0/);
  });
});

describe("formatSignedPercent", () => {
  it("adds + for positive values", () => {
    const result = formatSignedPercent(12.5);
    expect(result).toContain("+");
  });

  it("includes - for negative values", () => {
    const result = formatSignedPercent(-5.0);
    expect(result).toContain("-");
  });

  it("formats null as em-dash", () => {
    const result = formatSignedPercent(null);
    expect(result).toBe("—");
  });
});

describe("formatCompactVnd", () => {
  it("compacts millions", () => {
    const result = formatCompactVnd(50000000);
    expect(result).toMatch(/50|50M|50tr/i);
  });
});

describe("businessToday / addDays / formatDayMonth", () => {
  it("businessToday returns YYYY-MM-DD format", () => {
    const today = businessToday();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("addDays adds correctly", () => {
    const today = "2025-01-15";
    expect(addDays(today, 1)).toBe("2025-01-16");
    expect(addDays(today, -1)).toBe("2025-01-14");
  });

  it("formatDayMonth returns short date string", () => {
    const result = formatDayMonth("2025-06-01");
    expect(result).toBeTruthy();
    // Should contain day and/or month information
    expect(result.length).toBeGreaterThan(0);
  });
});
