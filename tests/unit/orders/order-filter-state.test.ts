/**
 * The filter state of the order list: defaults, the dashboard link, validation and the EP-025 query
 * (REQ-023 phase O1; AC-023-10, 15, 16, 17, 18, 22, 23, 24, 55, 56; BR-113, BR-115, BR-116, BR-129).
 * Pure functions, nothing rendered.
 */
import { describe, it, expect } from "vitest";
import { buildQuery } from "@/lib/api/query";
import {
  ORDER_STATUS_CODES,
  applyQuickValues,
  defaultFilterState,
  normalizeQuickValues,
  parseOrderLink,
  quickValuesOf,
  toOrderQuery,
  validateQuickValues,
  type OrderQuickValues,
} from "@/features/orders/order-filter-state";
import { CAU_GIAY, TAY_SON } from "./order-test-support";

const TODAY = "2026-12-30";

const values = (extra: Partial<OrderQuickValues> = {}): OrderQuickValues => ({
  ...quickValuesOf(defaultFilterState(TODAY), null),
  ...extra,
});

describe("defaultFilterState (BR-115, AC-023-15)", () => {
  it("starts at today minus 60 days and ends today, with nothing else applied", () => {
    expect(defaultFilterState(TODAY)).toEqual({
      number: "",
      customer: "",
      product: "",
      status: "",
      from: "2026-10-31",
      to: "2026-12-30",
      drawer: {},
    });
  });

  it("subtracts 60 calendar days across a month and a year end", () => {
    expect(defaultFilterState("2026-03-01").from).toBe("2025-12-31");
    expect(defaultFilterState("2026-02-28").from).toBe("2025-12-30");
  });

  it("takes the status of a dashboard link and leaves the range at its default (BR-129)", () => {
    const f = defaultFilterState(TODAY, 55);
    expect(f.status).toBe("55");
    expect([f.from, f.to]).toEqual(["2026-10-31", "2026-12-30"]);
  });
});

describe("ORDER_STATUS_CODES (ADR-022)", () => {
  it("lists the 18 codes once each", () => {
    expect(ORDER_STATUS_CODES).toHaveLength(18);
    expect(new Set(ORDER_STATUS_CODES).size).toBe(18);
    expect([...ORDER_STATUS_CODES].sort((a, b) => a - b)).toEqual([
      40, 42, 43, 54, 55, 56, 57, 58, 59, 60, 61, 63, 64, 68, 71, 72, 73, 74,
    ]);
  });
});

describe("parseOrderLink (BR-129, AC-023-24)", () => {
  it("reads a status of the 18 codes and a store uuid", () => {
    expect(parseOrderLink({ status: "55", depotId: TAY_SON })).toEqual({ status: 55, depotId: TAY_SON });
  });

  it.each([[ "54" ], [ "72" ], [ "40" ]])("accepts the code %s", (code) => {
    expect(parseOrderLink({ status: code }).status).toBe(Number(code));
  });

  it.each([["99"], ["0"], ["-54"], ["54.0"], ["054"], ["54abc"], ["abc"], [""], [" 54"], ["1e2"], ["+54"]])(
    "ignores the status %j",
    (status) => {
      expect(parseOrderLink({ status })).toEqual({});
    },
  );

  it("ignores a repeated or missing parameter", () => {
    expect(parseOrderLink({ status: ["54", "55"], depotId: [TAY_SON, CAU_GIAY] })).toEqual({});
    expect(parseOrderLink({ status: undefined, depotId: undefined })).toEqual({});
    expect(parseOrderLink({})).toEqual({});
  });

  it.each([["not-a-uuid"], ["0193b8a4"], [`${TAY_SON}0`], [TAY_SON.slice(1)], ["Tây Sơn"], ["Linh 0981615863"], [""]])(
    "ignores the store %j",
    (depotId) => {
      expect(parseOrderLink({ depotId })).toEqual({});
    },
  );

  it("keeps the good value when the other one is bad", () => {
    expect(parseOrderLink({ status: "99", depotId: TAY_SON })).toEqual({ depotId: TAY_SON });
    expect(parseOrderLink({ status: "42", depotId: "x" })).toEqual({ status: 42 });
  });

  it("writes the store id in lower case, as the store list does", () => {
    expect(parseOrderLink({ depotId: TAY_SON.toUpperCase() })).toEqual({ depotId: TAY_SON });
  });

  it("ignores every other parameter, so a name or a phone in the address is never read", () => {
    expect(parseOrderLink({ customer: "Linh", phone: "0981615863", number: "2614" })).toEqual({});
  });
});

describe("validateQuickValues (BR-115, AC-023-17)", () => {
  it("accepts the default values", () => {
    expect(validateQuickValues(values())).toEqual({});
  });

  it("refuses Từ after Đến, on the range", () => {
    expect(validateQuickValues(values({ from: "2026-12-31", to: "2026-12-30" }))).toEqual({
      range: "Ngày bắt đầu không được sau ngày kết thúc.",
    });
  });

  it("accepts one day, from equal to to", () => {
    expect(validateQuickValues(values({ from: "2026-12-30", to: "2026-12-30" }))).toEqual({});
  });

  it("refuses an empty or half-typed date", () => {
    const message = "Chọn ngày bắt đầu và ngày kết thúc.";
    expect(validateQuickValues(values({ from: "" })).range).toBe(message);
    expect(validateQuickValues(values({ to: "" })).range).toBe(message);
    expect(validateQuickValues(values({ to: "2026-12" })).range).toBe(message);
  });

  it("accepts 366 days and refuses 367, both ends counted (ASSUMPTION A-2)", () => {
    expect(validateQuickValues(values({ from: "2025-12-30", to: "2026-12-30" }))).toEqual({});
    expect(validateQuickValues(values({ from: "2025-12-29", to: "2026-12-30" })).range).toBe(
      "Khoảng thời gian không quá 366 ngày.",
    );
  });

  it.each([["2614"], ["1"], ["9223372036854775807"], ["  2614  "], ["0002614"]])("accepts the ID %j", (number) => {
    expect(validateQuickValues(values({ number })).number).toBeUndefined();
  });

  it.each([["0"], ["00"], ["-1"], ["26 14"], ["26a"], ["2.5"], ["9223372036854775808"], ["99999999999999999999"]])(
    "refuses the ID %j, on the ID field",
    (number) => {
      expect(validateQuickValues(values({ number }))).toEqual({ number: "ID chỉ gồm chữ số, từ 1 trở lên." });
    },
  );

  it("treats a blank ID as not applied", () => {
    expect(validateQuickValues(values({ number: "   " }))).toEqual({});
  });

  it("reports both errors together", () => {
    const found = validateQuickValues(values({ number: "x", from: "2026-12-31" }));
    expect(Object.keys(found).sort()).toEqual(["number", "range"]);
  });
});

describe("normalizeQuickValues", () => {
  it("trims the text and cuts it to the server limit of 100", () => {
    const out = normalizeQuickValues(
      values({ number: " 2614 ", customer: `  ${"a".repeat(120)}  `, product: "  valentino " }),
    );
    expect(out.number).toBe("2614");
    expect(out.customer).toBe("a".repeat(100));
    expect(out.product).toBe("valentino");
  });

  it("keeps the dates, the status and the store as they are", () => {
    const v = values({ status: "55", depotId: TAY_SON });
    expect(normalizeQuickValues(v)).toEqual(v);
  });
});

describe("applyQuickValues (BR-116)", () => {
  it("replaces the quick values and keeps the drawer-only values", () => {
    const applied = {
      ...defaultFilterState(TODAY),
      customer: "cũ",
      drawer: { note: "lattafa", totalQuantityFrom: 5, stockIssued: false, completedFrom: "2026-12-29", completedTo: "2026-12-29" },
    };
    const next = applyQuickValues(applied, values({ number: "2614", customer: "linh", status: "42", from: "2026-12-01", to: "2026-12-20" }));
    expect(next).toMatchObject({ number: "2614", customer: "linh", product: "", status: "42", from: "2026-12-01", to: "2026-12-20" });
    expect(next.drawer).toBe(applied.drawer);
    expect(next.drawer).toEqual({ note: "lattafa", totalQuantityFrom: 5, stockIssued: false, completedFrom: "2026-12-29", completedTo: "2026-12-29" });
  });

  it("does not carry the store, which is the shared header value", () => {
    const next = applyQuickValues(defaultFilterState(TODAY), values({ depotId: CAU_GIAY }));
    expect(next).not.toHaveProperty("depotId");
  });
});

describe("toOrderQuery (EP-025)", () => {
  const base = { filters: defaultFilterState(TODAY), depotId: null, statusGroup: null, sort: "-createdAt" as const, page: 1 };

  it("asks for page 1 of 50, newest first, for the default range and every store", () => {
    expect(buildQuery(toOrderQuery(base) as Record<string, string | number | boolean | null | undefined>)).toBe(
      "?page=1&pageSize=50&sort=-createdAt&from=2026-10-31&to=2026-12-30",
    );
  });

  it("sends the tab as statusGroup and the status select as status, both together (AC-023-10)", () => {
    const q = toOrderQuery({ ...base, filters: { ...base.filters, status: "60" }, statusGroup: "shipping" });
    expect(q).toMatchObject({ statusGroup: "shipping", status: 60 });
  });

  it("sends the store, the sort and the page", () => {
    expect(toOrderQuery({ ...base, depotId: CAU_GIAY, sort: "-number", page: 3 })).toMatchObject({
      depotId: CAU_GIAY,
      sort: "-number",
      page: 3,
    });
  });

  it("sends the applied ID as typed digits, so one beyond a JS number is not rounded", () => {
    const q = toOrderQuery({ ...base, filters: { ...base.filters, number: "9223372036854775807" } });
    expect(q.number).toBe("9223372036854775807");
  });

  it("drops a status that is not one of the 18 codes", () => {
    expect(toOrderQuery({ ...base, filters: { ...base.filters, status: "99" } }).status).toBeUndefined();
    expect(toOrderQuery({ ...base, filters: { ...base.filters, status: "abc" } }).status).toBeUndefined();
  });

  it("passes the drawer-only values on and lets the quick values win a clash", () => {
    const q = toOrderQuery({
      ...base,
      filters: { ...base.filters, customer: "linh", drawer: { note: "lattafa", categoryId: "c1", stockIssued: false } },
    });
    expect(q).toMatchObject({ customer: "linh", note: "lattafa", categoryId: "c1", stockIssued: false });
  });

  it("has no key for Hãng vận chuyển or Mã vận đơn, whatever the state holds (BR-122, AC-023-23)", () => {
    const filters = { ...defaultFilterState(TODAY), drawer: {}, carrier: "TVC", trackingCode: "913324967", carrierCode: "TVC" };
    const keys = Object.keys(toOrderQuery({ ...base, filters }));
    expect(keys.filter((k) => /carrier|tracking|vận/i.test(k))).toEqual([]);
  });

  it("puts nothing about a name or a phone anywhere but its own parameter", () => {
    const q = toOrderQuery({ ...base, filters: { ...base.filters, customer: "0981615863" } });
    expect(Object.entries(q).filter(([, v]) => v === "0981615863").map(([k]) => k)).toEqual(["customer"]);
  });
});
