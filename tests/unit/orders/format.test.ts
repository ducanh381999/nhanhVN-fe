/**
 * formatCreatedAt: dd/MM/yyyy HH:mm in Vietnam time (AC-023-59).
 */
import { describe, it, expect } from "vitest";
import { formatCreatedAt } from "@/features/orders/format";

describe("formatCreatedAt", () => {
  it("AC-023-59: 10:36 UTC on 29/12/2026 is 17:36 in Vietnam", () => {
    expect(formatCreatedAt("2026-12-29T10:36:00.000Z")).toBe("29/12/2026 17:36");
  });

  it("writes midnight as 00:00 and moves to the next Vietnam day", () => {
    expect(formatCreatedAt("2026-12-29T17:00:00.000Z")).toBe("30/12/2026 00:00");
  });

  it("moves to the next year at the end of 31/12 UTC", () => {
    expect(formatCreatedAt("2026-12-31T17:30:00.000Z")).toBe("01/01/2027 00:30");
  });

  it("pads day, month, hour and minute to two digits", () => {
    expect(formatCreatedAt("2026-03-05T21:05:00.000Z")).toBe("06/03/2026 04:05");
  });

  it("keeps the day before the Vietnam boundary", () => {
    expect(formatCreatedAt("2026-12-29T16:59:00.000Z")).toBe("29/12/2026 23:59");
  });
});
