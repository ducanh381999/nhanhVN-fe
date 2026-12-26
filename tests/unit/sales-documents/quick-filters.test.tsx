/**
 * QuickFilterBar: the five quick filters, the split "Lọc" button, and their validation
 * (AC-021-1, -19..23, -25, AC-021-37).
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { QuickFilterBar } from "@/features/sales-documents/QuickFilterBar";
import { defaultFilterState } from "@/features/sales-documents/filter-state";
import { RETAIL_CHANNEL } from "@/features/retail-sales/retail-channel";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      json({
        items: [
          { id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" },
          { id: CAU_GIAY, code: "CG", name: "Cầu Giấy", type: "store" },
        ],
      }),
    ),
  );
});
afterEach(() => vi.unstubAllGlobals());

const APPLIED = defaultFilterState("2026-12-26");

function StoreProbe() {
  const { depotId } = useDepotFilter();
  return <output data-testid="header-store">{depotId ?? "all"}</output>;
}

function setup(props: Partial<React.ComponentProps<typeof QuickFilterBar>> = {}) {
  const onApply = vi.fn();
  renderWithProviders(
    <>
      <StoreProbe />
      <QuickFilterBar config={RETAIL_CHANNEL} applied={APPLIED} onApply={onApply} {...props} />
    </>,
  );
  return { onApply };
}

describe("QuickFilterBar fields", () => {
  it("shows ID Hóa đơn, Cửa hàng, Thời gian, Khách hàng, Sản phẩm and Lọc (AC-021-1)", () => {
    setup();
    expect(screen.getByLabelText("ID Hóa đơn")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Cửa hàng" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Thời gian" })).toBeInTheDocument();
    expect(screen.getByLabelText("Khách hàng")).toBeInTheDocument();
    expect(screen.getByLabelText("Sản phẩm")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lọc" })).toBeEnabled();
  });

  it("starts Thời gian at the applied range (AC-021-2)", () => {
    setup();
    expect(screen.getByLabelText("Thời gian: từ ngày")).toHaveValue("2026-12-16");
    expect(screen.getByLabelText("Thời gian: đến ngày")).toHaveValue("2026-12-26");
  });

  it("limits the free-text fields to the server limit of 100", () => {
    setup();
    expect(screen.getByLabelText("Khách hàng")).toHaveAttribute("maxlength", "100");
    expect(screen.getByLabelText("Sản phẩm")).toHaveAttribute("maxlength", "100");
  });
});

describe("apply", () => {
  it("applies every quick filter together, trimmed, on Lọc (AC-021-25)", async () => {
    const { onApply } = setup();
    await userEvent.type(screen.getByLabelText("ID Hóa đơn"), " 2614 ");
    await userEvent.type(screen.getByLabelText("Khách hàng"), "  linh ");
    await userEvent.type(screen.getByLabelText("Sản phẩm"), "valentino");
    fireEvent.change(screen.getByLabelText("Thời gian: từ ngày"), { target: { value: "2026-12-01" } });
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    expect(onApply).toHaveBeenCalledWith({
      number: "2614",
      customer: "linh",
      product: "valentino",
      from: "2026-12-01",
      to: "2026-12-26",
    });
  });

  it("applies with the Enter key", async () => {
    const { onApply } = setup();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh{Enter}");
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("applies nothing until Lọc is pressed", async () => {
    const { onApply } = setup();
    await userEvent.type(screen.getByLabelText("Sản phẩm"), "valentino");
    expect(onApply).not.toHaveBeenCalled();
  });

  it("shows a message on the range and applies nothing when Từ is after Đến (AC-021-19)", async () => {
    const { onApply } = setup();
    fireEvent.change(screen.getByLabelText("Thời gian: từ ngày"), { target: { value: "2026-12-30" } });
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày bắt đầu không được sau ngày kết thúc.");
    expect(screen.getByLabelText("Thời gian: từ ngày")).toHaveAttribute("aria-invalid", "true");
    expect(onApply).not.toHaveBeenCalled();
  });

  it("clears the range message once a valid range is applied", async () => {
    const { onApply } = setup();
    fireEvent.change(screen.getByLabelText("Thời gian: từ ngày"), { target: { value: "2026-12-30" } });
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    fireEvent.change(screen.getByLabelText("Thời gian: từ ngày"), { target: { value: "2026-12-20" } });
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("rejects a non-numeric ID without calling the server", async () => {
    const { onApply } = setup();
    await userEvent.type(screen.getByLabelText("ID Hóa đơn"), "26a");
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    expect(screen.getByRole("alert")).toHaveTextContent("ID chỉ gồm chữ số");
    expect(screen.getByLabelText("ID Hóa đơn")).toHaveAttribute("aria-invalid", "true");
    expect(onApply).not.toHaveBeenCalled();
  });
});

describe("Cửa hàng", () => {
  it("lists all stores and the loaded stores", async () => {
    setup();
    expect(await screen.findByRole("option", { name: "Cầu Giấy" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Tất cả cửa hàng" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Tây Sơn" })).toBeInTheDocument();
  });

  it("is the header store state: picking a store changes it at once, without Lọc (AC-021-23)", async () => {
    const { onApply } = setup();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    expect(screen.getByTestId("header-store")).toHaveTextContent(CAU_GIAY);
    expect(onApply).not.toHaveBeenCalled();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Cửa hàng" }), "");
    await waitFor(() => expect(screen.getByTestId("header-store")).toHaveTextContent("all"));
  });
});

describe("split Lọc button (AC-021-37)", () => {
  it("shows the arrow disabled with the hint while no drawer exists", () => {
    setup();
    const arrow = screen.getByRole("button", { name: "Bộ lọc nâng cao" });
    expect(arrow).toBeDisabled();
    expect(arrow).toHaveAttribute("title", "Chưa hỗ trợ");
  });

  it("opens the drawer through the arrow when one is given, and Lọc still only applies", async () => {
    const onOpenDrawer = vi.fn();
    const { onApply } = setup({ onOpenDrawer });
    await userEvent.click(screen.getByRole("button", { name: "Bộ lọc nâng cao" }));
    expect(onOpenDrawer).toHaveBeenCalledTimes(1);
    expect(onApply).not.toHaveBeenCalled();
  });

  it("shows no save-filter or column-settings control", () => {
    setup();
    expect(screen.queryByRole("button", { name: /lưu bộ lọc|cài đặt cột|cột/i })).toBeNull();
  });
});
