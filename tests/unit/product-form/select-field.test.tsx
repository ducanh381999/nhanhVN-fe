/**
 * T-289 R-2 (F-195, AC-007-15, AC-007-22, AC-007-24): a select field of the product form that has a
 * validation error is marked invalid like a text field is: `aria-invalid`, the message as its
 * description, and the danger border (PD-18, extended to selects by the PO on 2026-12-24). The
 * messages and accessible names are unchanged; `product-form.test.tsx` and the coverage test are
 * not edited.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import { stubProductApi } from "../test-utils/product-api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

import { SelectField } from "@/features/product-form/fields";
import { ProductForm } from "@/features/product-form/ProductForm";

const OPTIONS = [
  { value: "", label: "Chọn" },
  { value: "standard", label: "Sản phẩm" },
];

beforeEach(() => {
  stubProductApi();
});
afterEach(() => vi.unstubAllGlobals());

describe("SelectField error state", () => {
  it("marks the select invalid and describes it by the message", () => {
    render(
      <SelectField
        label="Loại sản phẩm"
        required
        options={OPTIONS}
        value=""
        onChange={vi.fn()}
        error="Vui lòng chọn loại sản phẩm."
      />,
    );
    const select = screen.getByRole("combobox", { name: "Loại sản phẩm" });
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(select).toHaveAccessibleDescription("Vui lòng chọn loại sản phẩm.");
    expect(select).toHaveClass("aria-invalid:border-danger");
    const message = screen.getByRole("alert");
    expect(message).toHaveTextContent("Vui lòng chọn loại sản phẩm.");
    expect(select).toHaveAttribute("aria-describedby", message.id);
    expect(message.id).not.toBe("");
  });

  it("sets no aria-invalid and no description without an error", () => {
    render(<SelectField label="Trạng thái" options={OPTIONS} value="" onChange={vi.fn()} />);
    const select = screen.getByRole("combobox", { name: "Trạng thái" });
    expect(select).not.toHaveAttribute("aria-invalid");
    expect(select).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByRole("alert")).toBeNull();
    // The danger border is a class that only applies while aria-invalid is set.
    expect(select).toHaveClass("aria-invalid:border-danger");
  });

  it("keeps the accessible name from ariaLabel or the label when the visible label is hidden", () => {
    render(
      <>
        <SelectField label="VAT bán" hideLabel options={OPTIONS} value="" onChange={vi.fn()} error="Sai." />
        <SelectField label="Cửa hàng" ariaLabel="Cửa hàng tồn đầu" options={OPTIONS} value="" onChange={vi.fn()} />
      </>,
    );
    expect(screen.getByRole("combobox", { name: "VAT bán" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("combobox", { name: "Cửa hàng tồn đầu" })).not.toHaveAttribute("aria-invalid");
  });

  it("links each field to its own message when two fields fail", () => {
    render(
      <>
        <SelectField label="Loại sản phẩm" options={OPTIONS} value="" onChange={vi.fn()} error="Lỗi một." />
        <SelectField label="Trạng thái" options={OPTIONS} value="" onChange={vi.fn()} error="Lỗi hai." />
      </>,
    );
    expect(screen.getByRole("combobox", { name: "Loại sản phẩm" })).toHaveAccessibleDescription("Lỗi một.");
    expect(screen.getByRole("combobox", { name: "Trạng thái" })).toHaveAccessibleDescription("Lỗi hai.");
  });
});

describe("ProductForm select error after submit", () => {
  it("marks the store select invalid when an opening stock has no store", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ProductForm />);
    await user.type(screen.getByRole("textbox", { name: "Tên sản phẩm" }), "Flora");
    await user.type(screen.getByRole("textbox", { name: "Tồn đầu" }), "1");
    await user.click(screen.getByRole("button", { name: "Lưu" }));

    expect(await screen.findByText("Vui lòng chọn cửa hàng.")).toBeInTheDocument();
    const store = screen.getByRole("combobox", { name: "Cửa hàng" });
    expect(store).toHaveAttribute("aria-invalid", "true");
    expect(store).toHaveAccessibleDescription("Vui lòng chọn cửa hàng.");
    expect(store).toHaveClass("aria-invalid:border-danger");
    // A select without an error stays unmarked.
    expect(screen.getByRole("combobox", { name: "Trạng thái" })).not.toHaveAttribute("aria-invalid");
  });
});
