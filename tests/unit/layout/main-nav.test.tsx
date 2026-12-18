import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import React from "react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/customers",
}));

import { Sidebar } from "@/components/layout/sidebar";

afterEach(cleanup);

describe("Main horizontal navigation", () => {
  it("renders all top-level items", () => {
    render(<Sidebar />);
    for (const label of [
      "Tổng quan",
      "Sản phẩm",
      "Kho hàng",
      "Kênh bán",
      "Đơn hàng",
      "Khách hàng",
      "Kế toán",
      "Báo cáo",
      "Website",
      "Khuyến mại",
      "Cài đặt",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("marks the item containing the current route as current", () => {
    render(<Sidebar />);
    expect(screen.getByRole("button", { name: "Khách hàng" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("opens the submenu on click and closes on Escape", () => {
    render(<Sidebar />);
    expect(screen.queryByText("Lô sản phẩm")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sản phẩm" }));
    expect(screen.getByText("Lô sản phẩm")).toBeInTheDocument();
    expect(screen.getByText("Nhà cung cấp")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("Lô sản phẩm")).not.toBeInTheDocument();
  });

  it("shows nested items and the add-channel action under Kênh bán", () => {
    render(<Sidebar />);
    fireEvent.click(screen.getByRole("button", { name: "Kênh bán" }));
    expect(screen.getByText("Bán lẻ")).toBeInTheDocument();
    expect(screen.getByText(/Thêm kênh bán/)).toBeInTheDocument();
  });
});
