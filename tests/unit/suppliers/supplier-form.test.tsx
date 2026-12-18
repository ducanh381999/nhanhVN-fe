/**
 * SCR-021 supplier form (AC-018-7..19, AC-018-48). fetch stubbed here only.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({ id: "s1" }),
}));

import { SupplierForm } from "@/features/suppliers/SupplierForm";
import { SupplierEditScreen } from "@/features/suppliers/SupplierEditScreen";
import type { SupplierDetail } from "@/features/suppliers/types";

const detail: SupplierDetail = {
  id: "s1",
  code: "NCC01",
  name: "Công ty A",
  type: "business",
  phone: "0365664813",
  status: "inactive",
  createdByName: "admin",
  note: null,
  createdAt: "2026-12-18T02:00:00.000Z",
  updatedAt: "2026-12-18T02:00:00.000Z",
  email: null,
  address: "12 Trần Thái Tông",
  taxNumber: "0123456789",
  idCardNumber: null,
  bankName: null,
  bankBranch: null,
  bankAccountNumber: null,
  bankAccountHolder: null,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
const writes = () => fetchMock.mock.calls.filter((c) => (c[1] as RequestInit | undefined)?.method);

beforeEach(() => {
  push.mockClear();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

/** Matches the label text exactly, allowing the trailing required asterisk. */
const labelRe = (label: string) =>
  new RegExp(`^${label.replace(/[|\\^$.*+?()[\]{}]/g, "\\$&")}\\*?$`);

async function typeInto(label: string, value: string) {
  await userEvent.type(screen.getByLabelText(labelRe(label), { selector: "input" }), value);
}

describe("SupplierForm create", () => {
  it("has defaults and both cards", () => {
    renderWithProviders(<SupplierForm />);
    expect(screen.getByRole("heading", { name: "Thông tin" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Thanh toán" })).toBeInTheDocument();
    expect(screen.getByLabelText("Trạng thái")).toHaveValue("active");
    expect(screen.getByLabelText("Loại")).toHaveValue("individual");
    expect(screen.getByRole("button", { name: "Lưu" })).toBeInTheDocument();
  });

  it.each([
    ["empty name (AC-018-8)", [], "name", "Tên nhà cung cấp là bắt buộc"],
    ["spaces-only name", [["Tên", "   "]], "name", "Tên nhà cung cấp là bắt buộc"],
    ["bad phone (AC-018-10)", [["Tên", "A"], ["Số điện thoại", "1234567890"]], "phone", "10 chữ số"],
    ["bad tax number (AC-018-11)", [["Tên", "A"], ["Mã số thuế", "12345"]], "taxNumber", "10 hoặc 13"],
    ["bad email (AC-018-12)", [["Tên", "A"], ["Email", "user@"]], "email", "Email không hợp lệ"],
    ["non-digit account (AC-018-13)", [["Tên", "A"], ["Số tài khoản", "12ab"]], "bankAccountNumber", "chỉ gồm chữ số"],
    ["bad id card", [["Tên", "A"], ["CMND | CCCD", "1234"]], "idCardNumber", "9 hoặc 12"],
    ["bad code", [["Tên", "A"], ["Mã", "a b"]], "code", "Mã chỉ gồm"],
  ] as const)("blocks save on %s", async (_n, entries, _field, message) => {
    renderWithProviders(<SupplierForm />);
    for (const [l, v] of entries) await typeInto(l, v);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText(new RegExp(message))).toBeInTheDocument();
    // The depot provider in the test wrapper fetches /depots; nothing may reach /suppliers.
    expect(fetchMock.mock.calls.some((c) => String(c[0]).includes("/suppliers"))).toBe(false);
  });

  it("sends empty optionals as null with defaults, then returns to the list", async () => {
    fetchMock.mockImplementation(async () => json({ ...detail }, 201));
    renderWithProviders(<SupplierForm />);
    await typeInto("Tên", "  Công ty B ");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/products/suppliers"));
    const [url, init] = writes()[0] as [string, RequestInit];
    expect(url).toContain("/api/v1/suppliers");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      name: "Công ty B",
      code: null,
      status: "active",
      type: "individual",
      phone: null,
      email: null,
      address: null,
      taxNumber: null,
      idCardNumber: null,
      bankName: null,
      bankBranch: null,
      bankAccountNumber: null,
      bankAccountHolder: null,
      note: null,
    });
  });

  it("shows 409 errors inline on code and taxNumber", async () => {
    fetchMock.mockImplementation(async () =>
      json(
        {
          title: "Conflict",
          status: 409,
          traceId: "t",
          errors: { code: ["Mã nhà cung cấp đã tồn tại."], taxNumber: ["Mã số thuế đã được sử dụng."] },
        },
        409,
      ),
    );
    renderWithProviders(<SupplierForm />);
    await typeInto("Tên", "A");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Mã nhà cung cấp đã tồn tại.")).toBeInTheDocument();
    expect(screen.getByText("Mã số thuế đã được sử dụng.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("F-130: shows a message when a 400 carries only keys that have no rendered field", async () => {
    fetchMock.mockImplementation(async () =>
      json({ title: "Bad Request", status: 400, traceId: "t", errors: { body: ["Dữ liệu không hợp lệ."] } }, 400),
    );
    renderWithProviders(<SupplierForm />);
    await typeInto("Tên", "A");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Không thể lưu nhà cung cấp. Vui lòng thử lại.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("F-130: shows a server error for status and type under their selects", async () => {
    fetchMock.mockImplementation(async () =>
      json(
        {
          title: "Bad Request",
          status: 400,
          traceId: "t",
          errors: { status: ["Trạng thái không hợp lệ."], type: ["Loại không hợp lệ."] },
        },
        400,
      ),
    );
    renderWithProviders(<SupplierForm />);
    await typeInto("Tên", "A");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Trạng thái không hợp lệ.")).toBeInTheDocument();
    expect(screen.getByText("Loại không hợp lệ.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("keeps input and shows a generic message on other errors", async () => {
    fetchMock.mockImplementation(async () => json({ title: "boom", status: 500, traceId: "t" }, 500));
    renderWithProviders(<SupplierForm />);
    await typeInto("Tên", "Giữ lại");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Không thể lưu nhà cung cấp. Vui lòng thử lại.")).toBeInTheDocument();
    expect(screen.getByLabelText(labelRe("Tên"), { selector: "input" })).toHaveValue("Giữ lại");
    expect(screen.queryByText("boom")).toBeNull();
  });
});

describe("SupplierForm edit", () => {
  it("pre-fills and PUTs the full replacement; own legacy code is accepted", async () => {
    fetchMock.mockImplementation(async () => json(detail));
    renderWithProviders(<SupplierForm initialData={{ ...detail, code: "ncc 01" }} />);
    expect(screen.getByLabelText(labelRe("Tên"), { selector: "input" })).toHaveValue("Công ty A");
    expect(screen.getByLabelText("Trạng thái")).toHaveValue("inactive");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/products/suppliers"));
    const [url, init] = writes()[0] as [string, RequestInit];
    expect(url).toContain("/api/v1/suppliers/s1");
    expect(init.method).toBe("PUT");
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ code: "ncc 01", status: "inactive", type: "business", email: null });
  });
});

describe("SupplierEditScreen", () => {
  it("shows a not-found message on 404", async () => {
    fetchMock.mockImplementation(async () => json({ title: "Not Found", status: 404, traceId: "t" }, 404));
    renderWithProviders(<SupplierEditScreen />);
    expect(await screen.findByText("Không tìm thấy nhà cung cấp.")).toBeInTheDocument();
  });

  it("loads EP-031 and renders the form", async () => {
    fetchMock.mockImplementation(async () => json(detail));
    renderWithProviders(<SupplierEditScreen />);
    expect(await screen.findByDisplayValue("Công ty A")).toBeInTheDocument();
  });
});
