/**
 * The filter state of the order list: defaults, the dashboard link, validation and the EP-025 query
 * (REQ-023 phase O1; AC-023-10, 15, 16, 17, 18, 22, 23, 24, 55, 56; BR-113, BR-115, BR-116, BR-129), and
 * the drawer's draft of the 24 working fields: its start, normalization, checks and the way back to the
 * applied state (T-367; AC-023-29..42, BR-116, BR-147). Pure functions, nothing rendered.
 */
import { describe, it, expect } from "vitest";
import { buildQuery } from "@/lib/api/query";
import {
  CHARACTERISTICS,
  CUSTOMER_TYPES,
  DRAWER_FILTER_KEYS,
  ORDER_STATUS_CODES,
  PAYMENT_METHODS,
  applyQuickValues,
  defaultFilterState,
  drawerDraftOf,
  filtersFromDraft,
  normalizeDrawerDraft,
  normalizeQuickValues,
  parseOrderLink,
  quickValuesOf,
  toOrderQuery,
  validateDrawerDraft,
  validateQuickValues,
  type OrderDrawerDraft,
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

// ---- T-367: the drawer's draft ------------------------------------------------------------------------

const CHANNEL_WHOLESALE = "0194a000-0000-7000-8000-000000000002";
const CATEGORY = "0193c000-0000-7000-8000-000000000001";

/** Every working field filled, as the drawer holds it: all text. */
const FULL: OrderDrawerDraft = {
  number: "2614",
  customer: "linh",
  product: "valentino",
  status: "60",
  from: "2026-12-01",
  to: "2026-12-20",
  depotId: CAU_GIAY,
  confirmedFrom: "2026-12-26",
  confirmedTo: "2026-12-26",
  packedFrom: "2026-12-27",
  packedTo: "2026-12-27",
  shippedFrom: "2026-12-28",
  shippedTo: "2026-12-28",
  completedFrom: "2026-12-29",
  completedTo: "2026-12-30",
  channelId: CHANNEL_WHOLESALE,
  categoryId: CATEGORY,
  totalQuantityFrom: "5",
  totalQuantityTo: "7",
  lineQuantityFrom: "0",
  lineQuantityTo: "3",
  createdByName: "linh",
  salespersonName: "anh",
  companyName: "ABC",
  taxCode: "0312345678",
  customerType: "wholesale",
  customerTag: "VIP",
  characteristic: "debt",
  paymentMethod: "bankTransfer",
  stockIssued: "false",
  note: "lattafa",
};

/** The same, as the applied state keeps the 24 drawer-only values: numbers and a boolean. */
const FULL_DRAWER = {
  confirmedFrom: "2026-12-26",
  confirmedTo: "2026-12-26",
  packedFrom: "2026-12-27",
  packedTo: "2026-12-27",
  shippedFrom: "2026-12-28",
  shippedTo: "2026-12-28",
  completedFrom: "2026-12-29",
  completedTo: "2026-12-30",
  channelId: CHANNEL_WHOLESALE,
  categoryId: CATEGORY,
  totalQuantityFrom: 5,
  totalQuantityTo: 7,
  lineQuantityFrom: 0,
  lineQuantityTo: 3,
  createdByName: "linh",
  salespersonName: "anh",
  companyName: "ABC",
  taxCode: "0312345678",
  customerType: "wholesale",
  customerTag: "VIP",
  characteristic: "debt",
  paymentMethod: "bankTransfer",
  stockIssued: false,
  note: "lattafa",
} as const;

const draftOf = (extra: Partial<OrderDrawerDraft> = {}): OrderDrawerDraft => ({
  ...drawerDraftOf(defaultFilterState(TODAY), null),
  ...extra,
});

describe("the values of the enumerated fields (orders contract, EP-025)", () => {
  it("are the ones the contract lists", () => {
    expect([...CUSTOMER_TYPES]).toEqual(["retail", "wholesale"]);
    expect([...CHARACTERISTICS]).toEqual(["discount", "debt"]);
    expect([...PAYMENT_METHODS]).toEqual(["cash", "bankTransfer", "card", "other"]);
  });

  it("DRAWER_FILTER_KEYS holds the 24 drawer-only parameters", () => {
    expect([...DRAWER_FILTER_KEYS].sort()).toEqual(
      [
        "confirmedFrom", "confirmedTo", "packedFrom", "packedTo", "shippedFrom", "shippedTo",
        "categoryId", "channelId", "characteristic", "companyName", "completedFrom", "completedTo", "createdByName",
        "customerTag", "customerType", "lineQuantityFrom", "lineQuantityTo", "note", "paymentMethod", "salespersonName",
        "stockIssued", "taxCode", "totalQuantityFrom", "totalQuantityTo",
      ].sort(),
    );
  });
});

describe("drawerDraftOf (BR-116, ADR-037 D-4)", () => {
  it("starts from the default state with every drawer-only value blank", () => {
    const d = drawerDraftOf(defaultFilterState(TODAY), null);
    expect(d).toEqual({
      ...quickValuesOf(defaultFilterState(TODAY), null),
      ...Object.fromEntries(DRAWER_FILTER_KEYS.map((k) => [k, ""])),
    });
    expect(d).toMatchObject({ from: "2026-10-31", to: "2026-12-30", depotId: null, stockIssued: "" });
  });

  it("writes the applied numbers and booleans as text and takes the shared store", () => {
    const applied = { number: "2614", customer: "linh", product: "valentino", status: "60", from: "2026-12-01", to: "2026-12-20", drawer: FULL_DRAWER };
    expect(drawerDraftOf(applied, CAU_GIAY)).toEqual(FULL);
  });

  it("writes a quantity of 0 and a stockIssued of false, not blank", () => {
    const d = drawerDraftOf({ ...defaultFilterState(TODAY), drawer: { lineQuantityFrom: 0, stockIssued: false } }, null);
    expect(d.lineQuantityFrom).toBe("0");
    expect(d.stockIssued).toBe("false");
  });

  it("gives the draft back as the same applied state (nothing is lost on the way)", () => {
    const { filters, depotId } = filtersFromDraft(FULL);
    expect(drawerDraftOf(filters, depotId)).toEqual(FULL);
  });
});

describe("normalizeDrawerDraft", () => {
  it("trims the text and cuts each field to the server limit", () => {
    const long = "a".repeat(300);
    const out = normalizeDrawerDraft(
      draftOf({
        number: " 2614 ",
        customer: `  ${long}  `,
        createdByName: `  ${long}  `,
        salespersonName: long,
        companyName: long,
        taxCode: long,
        note: long,
        totalQuantityFrom: " 5 ",
        lineQuantityTo: " 3",
      }),
    );
    expect(out.number).toBe("2614");
    expect(out.customer).toBe("a".repeat(100));
    expect(out.createdByName).toBe("a".repeat(100));
    expect(out.salespersonName).toBe("a".repeat(100));
    expect(out.companyName).toBe("a".repeat(200));
    expect(out.taxCode).toBe("a".repeat(20));
    expect(out.note).toBe("a".repeat(100));
    expect(out.totalQuantityFrom).toBe("5");
    expect(out.lineQuantityTo).toBe("3");
  });

  it("makes a blank text empty so it is not sent", () => {
    const out = normalizeDrawerDraft(draftOf({ note: "   ", companyName: "\t", customer: " " }));
    expect([out.note, out.companyName, out.customer]).toEqual(["", "", ""]);
  });

  it("keeps the dates, the selects and the store as they are, and does not change its input", () => {
    const before = { ...FULL };
    expect(normalizeDrawerDraft(FULL)).toEqual(FULL);
    expect(FULL).toEqual(before);
  });
});

describe("validateDrawerDraft: the quantity ranges (BR-116, BR-147, AC-023-31)", () => {
  it("accepts the default draft and the full draft", () => {
    expect(validateDrawerDraft(draftOf())).toEqual({});
    expect(validateDrawerDraft(FULL)).toEqual({});
  });

  it.each([["0"], ["5"], ["999999999"], ["000000005"]])("accepts the quantity %j", (value) => {
    expect(validateDrawerDraft(draftOf({ totalQuantityFrom: value, lineQuantityTo: value }))).toEqual({});
  });

  it.each([["-1"], ["1.5"], ["1,5"], ["abc"], ["1e3"], ["1000000000"], ["5 5"], ["+5"], ["0x10"]])(
    "refuses the quantity %j, on its own field",
    (value) => {
      const message = "Chỉ nhập số nguyên từ 0 đến 999.999.999.";
      expect(validateDrawerDraft(draftOf({ totalQuantityFrom: value }))).toEqual({ totalQuantity: message });
      expect(validateDrawerDraft(draftOf({ totalQuantityTo: value }))).toEqual({ totalQuantity: message });
      expect(validateDrawerDraft(draftOf({ lineQuantityFrom: value }))).toEqual({ lineQuantity: message });
      expect(validateDrawerDraft(draftOf({ lineQuantityTo: value }))).toEqual({ lineQuantity: message });
    },
  );

  it("refuses Từ 5 and Đến 2 on that field (AC-023-31)", () => {
    expect(validateDrawerDraft(draftOf({ totalQuantityFrom: "5", totalQuantityTo: "2" }))).toEqual({
      totalQuantity: "Từ không được lớn hơn Đến.",
    });
    expect(validateDrawerDraft(draftOf({ lineQuantityFrom: "5", lineQuantityTo: "2" }))).toEqual({
      lineQuantity: "Từ không được lớn hơn Đến.",
    });
  });

  it.each([
    ["5", "5"],
    ["5", ""],
    ["", "2"],
    ["0", "0"],
    ["", ""],
    ["2", "999999999"],
  ])("accepts Từ %j and Đến %j: equal ends and either end alone are allowed (AC-023-32)", (from, to) => {
    expect(validateDrawerDraft(draftOf({ totalQuantityFrom: from, totalQuantityTo: to }))).toEqual({});
  });

  it("checks the two ranges apart and reports both", () => {
    const found = validateDrawerDraft(
      draftOf({ totalQuantityFrom: "9", totalQuantityTo: "1", lineQuantityFrom: "x" }),
    );
    expect(Object.keys(found).sort()).toEqual(["lineQuantity", "totalQuantity"]);
  });

  it("reports a number error of the quick bar next to a range error", () => {
    const found = validateDrawerDraft(draftOf({ number: "x", totalQuantityFrom: "9", totalQuantityTo: "1" }));
    expect(Object.keys(found).sort()).toEqual(["number", "totalQuantity"]);
  });
});

describe("validateDrawerDraft: Ngày tạo and Ngày giao hàng", () => {
  it("keeps the rules of the quick bar for Ngày tạo", () => {
    expect(validateDrawerDraft(draftOf({ from: "2026-12-31" }))).toEqual({ range: "Ngày bắt đầu không được sau ngày kết thúc." });
    expect(validateDrawerDraft(draftOf({ from: "" }))).toEqual({ range: "Chọn ngày bắt đầu và ngày kết thúc." });
  });

  it("refuses Ngày giao hàng with Từ after Đến, on its own field", () => {
    expect(validateDrawerDraft(draftOf({ completedFrom: "2026-12-30", completedTo: "2026-12-29" }))).toEqual({
      completedRange: "Ngày bắt đầu không được sau ngày kết thúc.",
    });
  });

  it.each([
    ["2026-12-29", "2026-12-29"],
    ["2026-12-29", ""],
    ["", "2026-12-29"],
    ["", ""],
  ])("accepts Ngày giao hàng %j to %j (one day, either end alone, none)", (completedFrom, completedTo) => {
    expect(validateDrawerDraft(draftOf({ completedFrom, completedTo }))).toEqual({});
  });

  it("accepts 366 days and refuses 367 for Ngày giao hàng, both ends counted (ASSUMPTION A-2)", () => {
    expect(validateDrawerDraft(draftOf({ completedFrom: "2025-12-30", completedTo: "2026-12-30" }))).toEqual({});
    expect(validateDrawerDraft(draftOf({ completedFrom: "2025-12-29", completedTo: "2026-12-30" }))).toEqual({
      completedRange: "Khoảng thời gian không quá 366 ngày.",
    });
  });

  it("does not check the length of a range with one end only", () => {
    expect(validateDrawerDraft(draftOf({ completedFrom: "2001-01-01" }))).toEqual({});
  });

  it("refuses a date that is not a date", () => {
    expect(validateDrawerDraft(draftOf({ completedFrom: "2026-12" })).completedRange).toBe("Chọn ngày hợp lệ.");
    expect(validateDrawerDraft(draftOf({ completedTo: "hôm qua" })).completedRange).toBe("Chọn ngày hợp lệ.");
  });
});

describe("filtersFromDraft: 'Lọc' of the drawer (BR-116)", () => {
  it("turns the full draft into the applied state and hands the store over", () => {
    const { filters, depotId } = filtersFromDraft(FULL);
    expect(depotId).toBe(CAU_GIAY);
    expect(filters).toEqual({
      number: "2614",
      customer: "linh",
      product: "valentino",
      status: "60",
      from: "2026-12-01",
      to: "2026-12-20",
      drawer: FULL_DRAWER,
    });
  });

  it("gives no key for a blank value and no store for 'Tất cả cửa hàng'", () => {
    const { filters, depotId } = filtersFromDraft(draftOf());
    expect(filters.drawer).toEqual({});
    expect(depotId).toBeNull();
  });

  it("sends a quantity of 0 (it is falsy but it is a value)", () => {
    expect(filtersFromDraft(draftOf({ totalQuantityFrom: "0", totalQuantityTo: "0" })).filters.drawer).toEqual({
      totalQuantityFrom: 0,
      totalQuantityTo: 0,
    });
  });

  it("sends only the end that is typed", () => {
    expect(filtersFromDraft(draftOf({ lineQuantityTo: "3" })).filters.drawer).toEqual({ lineQuantityTo: 3 });
    expect(filtersFromDraft(draftOf({ completedFrom: "2026-12-29" })).filters.drawer).toEqual({ completedFrom: "2026-12-29" });
  });

  it("turns Xuất kho into a boolean: Đã xuất kho true, Chưa xuất kho false", () => {
    expect(filtersFromDraft(draftOf({ stockIssued: "true" })).filters.drawer).toEqual({ stockIssued: true });
    expect(filtersFromDraft(draftOf({ stockIssued: "false" })).filters.drawer).toEqual({ stockIssued: false });
  });

  it("drops a value that is not one of the contract's values for an enumerated field", () => {
    const drawer = filtersFromDraft(
      draftOf({ customerType: "vip", characteristic: "everything", paymentMethod: "cheque", stockIssued: "maybe" }),
    ).filters.drawer;
    expect(drawer).toEqual({});
  });

  it.each([
    ["confirmedFrom", "confirmedTo", "confirmedRange"],
    ["packedFrom", "packedTo", "packedRange"],
    ["shippedFrom", "shippedTo", "shippedRange"],
  ] as const)("checks %s and %s as Ngày giao hàng, on %s", (from, to, key) => {
    expect(validateDrawerDraft(draftOf({ [from]: "2026-12-30", [to]: "2026-12-29" }))).toEqual({
      [key]: "Ngày bắt đầu không được sau ngày kết thúc.",
    });
    expect(validateDrawerDraft(draftOf({ [from]: "2025-12-29", [to]: "2026-12-30" }))).toEqual({
      [key]: "Khoảng thời gian không quá 366 ngày.",
    });
    expect(validateDrawerDraft(draftOf({ [from]: "2026-12" }))).toEqual({ [key]: "Chọn ngày hợp lệ." });
    expect(validateDrawerDraft(draftOf({ [to]: "2026-12-29" }))).toEqual({});
    expect(filtersFromDraft(draftOf({ [from]: "2026-12-29" })).filters.drawer).toEqual({ [from]: "2026-12-29" });
  });

  it("never holds a key outside the 24 drawer-only parameters", () => {
    const keys = Object.keys(filtersFromDraft(FULL).filters.drawer);
    expect(keys.sort()).toEqual([...DRAWER_FILTER_KEYS].sort());
  });

  it("does not put the store in the state: it is the shared header value", () => {
    expect(filtersFromDraft(FULL).filters).not.toHaveProperty("depotId");
  });
});

describe("toOrderQuery with all 24 working fields (AC-023-29, 32..43)", () => {
  /** Every parameter name of EP-025 in the orders contract. */
  const CONTRACT_PARAMS = [
    "page", "pageSize", "sort", "depotId", "statusGroup", "status", "from", "to", "number", "customer", "product",
    "totalQuantityFrom", "totalQuantityTo", "lineQuantityFrom", "lineQuantityTo", "createdByName", "salespersonName",
    "companyName", "taxCode", "customerType", "characteristic", "categoryId", "paymentMethod", "channelId",
    "customerTag", "stockIssued", "note", "completedFrom", "completedTo",
    "confirmedFrom", "confirmedTo", "packedFrom", "packedTo", "shippedFrom", "shippedTo",
  ];
  const query = () => {
    const { filters, depotId } = filtersFromDraft(FULL);
    const q = toOrderQuery({ filters, depotId, statusGroup: "shipping", sort: "number", page: 2 });
    return Object.fromEntries(new URLSearchParams(buildQuery(q as Record<string, string | number | boolean | null | undefined>)));
  };

  it("sends every filled field under its own parameter, once", () => {
    expect(query()).toEqual({
      page: "2",
      pageSize: "50",
      sort: "number",
      depotId: CAU_GIAY,
      statusGroup: "shipping",
      status: "60",
      from: "2026-12-01",
      to: "2026-12-20",
      number: "2614",
      customer: "linh",
      product: "valentino",
      confirmedFrom: "2026-12-26",
      confirmedTo: "2026-12-26",
      packedFrom: "2026-12-27",
      packedTo: "2026-12-27",
      shippedFrom: "2026-12-28",
      shippedTo: "2026-12-28",
      completedFrom: "2026-12-29",
      completedTo: "2026-12-30",
      channelId: CHANNEL_WHOLESALE,
      categoryId: CATEGORY,
      totalQuantityFrom: "5",
      totalQuantityTo: "7",
      lineQuantityFrom: "0",
      lineQuantityTo: "3",
      createdByName: "linh",
      salespersonName: "anh",
      companyName: "ABC",
      taxCode: "0312345678",
      customerType: "wholesale",
      customerTag: "VIP",
      characteristic: "debt",
      paymentMethod: "bankTransfer",
      stockIssued: "false",
      note: "lattafa",
    });
  });

  it("uses only parameter names of the contract, so a disabled field has no way in", () => {
    for (const name of Object.keys(query())) expect(CONTRACT_PARAMS).toContain(name);
  });

  it("sends none of the 25 disabled fields, even if the state were given a value for one", () => {
    const { filters } = filtersFromDraft(FULL);
    const poisoned = {
      ...filters,
      trackingCode: "913324967",
      carrier: "TVC",
      district: "Tây Hồ",
      codAmount: "1000",
      imei: "35",
    };
    const q = toOrderQuery({ filters: poisoned, depotId: null, statusGroup: null, sort: "-createdAt", page: 1 });
    for (const name of ["trackingCode", "carrier", "district", "codAmount", "imei"]) {
      expect(q).not.toHaveProperty(name);
    }
  });
});
