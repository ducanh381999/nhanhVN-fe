/**
 * LineItemGrid (T-308): line values, Số tồn, the over-stock mark, delete by checkbox, empty state
 * (AC-021-43, -85, -86, -95).
 */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { LineItemGrid } from "@/features/sales-documents/LineItemGrid";
import type { PosLine, StockState } from "@/features/sales-documents/pos-state";
import { RETAIL_POS_CHANNEL } from "@/features/retail-sales/retail-channel";

const labels = RETAIL_POS_CHANNEL.labels;

const line = (id: string, over: Partial<PosLine> = {}): PosLine => ({
  productId: id,
  code: `SP${id}`,
  name: `Sản phẩm ${id}`,
  imageFileId: null,
  imageUrl: null,
  unitPrice: 750_000,
  vatRate: 8,
  quantity: 1,
  stock: { status: "known", tracked: true, available: 10 },
  selected: false,
  ...over,
});

function setup(lines: PosLine[], extra: { storeSelected?: boolean } = {}) {
  const handlers = {
    onToggleSelected: vi.fn(),
    onRemoveSelected: vi.fn(),
    onRetryStock: vi.fn(),
  };
  renderWithProviders(
    <LineItemGrid labels={labels} lines={lines} storeSelected={extra.storeSelected ?? true} {...handlers} />,
  );
  return handlers;
}

const rowOf = (code: string) => screen.getByText(code).closest("tr")!;

describe("LineItemGrid", () => {
  it("shows quantity 1, price, Tiền hàng and Thành tiền of a new line (AC-021-43)", () => {
    setup([line("1")]);
    const cells = within(rowOf("SP1")).getAllByRole("cell");
    // tick, product, price, VAT, quantity, stock, Tiền hàng, Thành tiền
    expect(cells[2]).toHaveTextContent("750.000");
    expect(cells[3]).toHaveTextContent("8%");
    expect(cells[4]).toHaveTextContent("1");
    expect(cells[6]).toHaveTextContent("750.000");
    expect(cells[7]).toHaveTextContent("750.000");
    expect(screen.getByRole("columnheader", { name: "Giá bán lẻ" })).toBeInTheDocument();
  });

  it("shows a missing VAT rate as a dash", () => {
    setup([line("1", { vatRate: null })]);
    expect(within(rowOf("SP1")).getAllByRole("cell")[3]).toHaveTextContent("—");
  });

  it("shows the Số tồn of the store, with no mark when the stock covers the line (AC-021-85)", () => {
    setup([line("1", { stock: { status: "known", tracked: true, available: 4 } })]);
    const cell = within(rowOf("SP1")).getAllByRole("cell")[5];
    expect(cell).toHaveTextContent("4");
    expect(screen.queryByText("Vượt tồn kho")).not.toBeInTheDocument();
  });

  it("marks a line above the stock and one with no stock row (AC-021-86, -95)", () => {
    setup([
      line("1", { quantity: 5, stock: { status: "known", tracked: true, available: 4 } }),
      line("2", { stock: { status: "known", tracked: true, available: 0 } }),
    ]);
    expect(within(rowOf("SP1")).getByText("Vượt tồn kho")).toBeInTheDocument();
    const second = within(rowOf("SP2"));
    expect(second.getByText("Vượt tồn kho")).toBeInTheDocument();
    expect(second.queryByText("Không quản lý tồn kho")).not.toBeInTheDocument();
  });

  it("shows a service as not stock-managed and never marks it (BR-086)", () => {
    setup([line("1", { stock: { status: "known", tracked: false, available: null } })]);
    expect(within(rowOf("SP1")).getByText("Không quản lý tồn kho")).toBeInTheDocument();
    expect(screen.queryByText("Vượt tồn kho")).not.toBeInTheDocument();
  });

  it("shows a loading cell while the stock of a new store is asked", () => {
    const stock: StockState = { status: "loading" };
    setup([line("1", { stock })]);
    expect(within(rowOf("SP1")).getByText("Đang tải")).toBeInTheDocument();
  });

  it("offers a retry when the stock call failed", async () => {
    const { onRetryStock } = setup([line("1", { stock: { status: "error" } })]);
    expect(screen.getByRole("alert")).toHaveTextContent("Không tải được số tồn.");
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetryStock).toHaveBeenCalledTimes(1);
  });

  it("shows no Số tồn without a store", () => {
    setup([line("1")], { storeSelected: false });
    expect(within(rowOf("SP1")).getAllByRole("cell")[5]).toHaveTextContent("—");
  });

  it("ticks a line and deletes the ticked ones", async () => {
    const { onToggleSelected, onRemoveSelected } = setup([line("1"), line("2", { selected: true })]);
    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn dòng SP1" }));
    expect(onToggleSelected).toHaveBeenCalledWith("1", true);
    const del = screen.getByRole("button", { name: "Xóa dòng đã chọn" });
    expect(del).toBeEnabled();
    await userEvent.click(del);
    expect(onRemoveSelected).toHaveBeenCalledTimes(1);
  });

  it("disables delete while nothing is ticked", () => {
    setup([line("1")]);
    expect(screen.getByRole("button", { name: "Xóa dòng đã chọn" })).toBeDisabled();
  });

  it("shows an empty state for an invoice without lines (AC-021-40)", () => {
    setup([]);
    expect(screen.getByText("Chưa có sản phẩm")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
