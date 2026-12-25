/**
 * T-289 R-2 (F-194, AC-007-22, AC-007-24): the drawer selects are named by a real `<label htmlFor>`,
 * so a click on the label focuses the select, and the depot list error is the depot select's
 * description. The accessible names keep the same words as before. `fetch` is stubbed through the
 * shared product API stub; the existing drawer tests (`product-filter-drawer.test.tsx`) are unchanged.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import { CAU_GIAY, stubProductApi } from "../test-utils/product-api";
import { ProductFilterDrawer } from "@/features/products/ProductFilterDrawer";
import { EMPTY_FILTERS } from "@/features/products/filter-state";

const SELECT_LABELS = ["Cửa hàng", "Tồn", "Cha con", "Trạng thái tồn", "Loại", "Giá", "Trạng thái bán"];

beforeEach(() => {
  stubProductApi();
});
afterEach(() => vi.unstubAllGlobals());

function renderDrawer(depotsStatus: "loading" | "success" | "error" = "success") {
  renderWithProviders(
    <ProductFilterDrawer
      applied={EMPTY_FILTERS}
      depotId={null}
      depots={[{ id: CAU_GIAY, name: "Cầu Giấy" }]}
      depotsStatus={depotsStatus}
      categories={[]}
      categoriesStatus="success"
      brands={[]}
      brandsStatus="success"
      onApply={vi.fn()}
      onClear={vi.fn()}
      onClose={vi.fn()}
    />,
  );
  return within(screen.getByRole("dialog", { name: "Bộ lọc sản phẩm" }));
}

describe("ProductFilterDrawer select fields", () => {
  it.each(SELECT_LABELS)("names the %s select by its visible label and keeps the same words", (label) => {
    const drawer = renderDrawer();
    const select = drawer.getByLabelText(label, { selector: "input, select" });
    expect(select).toBe(drawer.getByRole("combobox", { name: label }));
    // The name comes from the label alone: no second aria-label, no hidden decoration.
    expect(select).not.toHaveAttribute("aria-label");
    expect(drawer.getByText(label, { selector: "label" })).not.toHaveAttribute("aria-hidden");
  });

  it.each(SELECT_LABELS)("focuses the %s select when its label is clicked", async (label) => {
    const user = userEvent.setup();
    const drawer = renderDrawer();
    await user.click(drawer.getByText(label, { selector: "label" }));
    expect(drawer.getByLabelText(label, { selector: "input, select" })).toHaveFocus();
  });

  it("describes the depot select by its list error", () => {
    const drawer = renderDrawer("error");
    const depot = drawer.getByRole("combobox", { name: "Cửa hàng" });
    expect(depot).toBeDisabled();
    expect(depot).toHaveAccessibleDescription("Không tải được danh sách.");
    const note = depot.getAttribute("aria-describedby");
    expect(note).toBeTruthy();
    expect(drawer.getByText("Không tải được danh sách.")).toHaveAttribute("id", note);
  });

  it("gives the depot select no description when its list loaded", () => {
    const drawer = renderDrawer("success");
    const depot = drawer.getByRole("combobox", { name: "Cửa hàng" });
    expect(depot).not.toHaveAttribute("aria-describedby");
    expect(depot).not.toBeDisabled();
  });

  it("keeps the weight condition select named by its own aria-label", () => {
    const drawer = renderDrawer();
    expect(drawer.getByRole("combobox", { name: "Điều kiện cân nặng" })).toBeInTheDocument();
  });
});
