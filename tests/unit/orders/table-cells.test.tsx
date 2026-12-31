/**
 * ProductCell and PaymentAmount (ADR-037 D-2): the two cells extracted from SalesInvoiceTable, as the
 * order table uses them. The invoice table's own tests (tests/unit/sales-documents/table.test.tsx)
 * prove they draw the same output there.
 */
import React from "react";
import { describe, it, expect } from "vitest";
import { renderWithProviders, screen, within } from "../test-utils/render";
import { PaymentAmount, ProductCell } from "@/features/sales-documents/table-cells";

describe("ProductCell", () => {
  const base = { imageFileId: null, imageUrl: null, productName: "Lattafa Khamrah", productCode: "SP00012" };

  it("shows the product name and its code", () => {
    renderWithProviders(<ProductCell line={base} />);
    expect(screen.getByText("Lattafa Khamrah")).toHaveClass("wrap-anywhere");
    expect(screen.getByText("SP00012")).toHaveClass("font-mono");
  });

  it("shows a hidden placeholder icon when the product has no image", () => {
    const { container } = renderWithProviders(<ProductCell line={base} />);
    expect(container.querySelector("img")).toBeNull();
    const placeholder = container.querySelector("span[aria-hidden='true'] svg.lucide-image");
    expect(placeholder).not.toBeNull();
  });

  it("shows the legacy image address as a decorative image", () => {
    const { container } = renderWithProviders(
      <ProductCell line={{ ...base, imageUrl: "https://img.example/khamrah.jpg" }} />,
    );
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("src", "https://img.example/khamrah.jpg");
    expect(img).toHaveAttribute("alt", "");
  });

  it("wraps a long name instead of widening the cell", () => {
    const name = "Nước hoa dung tích lớn ".repeat(10).trim();
    renderWithProviders(<ProductCell line={{ ...base, productName: name }} />);
    expect(screen.getByText(name)).toHaveClass("wrap-anywhere");
  });
});

describe("PaymentAmount", () => {
  it.each([
    ["cash", "Tiền mặt", "lucide-banknote"],
    ["bankTransfer", "Chuyển khoản", "lucide-landmark"],
    ["card", "Quẹt thẻ", "lucide-credit-card"],
    ["other", "Khác", "lucide-wallet"],
  ])("shows the icon of %s, its name for a screen reader, and the amount", (method, label, iconClass) => {
    const { container } = renderWithProviders(<PaymentAmount method={method} amount="2.635.000" />);
    expect(container.querySelector(`svg.${iconClass}`)).not.toBeNull();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText(`${label}:`, { exact: false })).toHaveClass("sr-only");
    expect(screen.getByText("2.635.000")).toBeInTheDocument();
  });

  it("reads an unknown method as Khác", () => {
    const { container } = renderWithProviders(<PaymentAmount method="voucher" amount="1.000" />);
    expect(container.querySelector("svg.lucide-wallet")).not.toBeNull();
    expect(within(container).getByText("Khác:", { exact: false })).toBeInTheDocument();
  });
});
