import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

afterEach(cleanup);
import { StoreSelector } from "@/components/layout/store-selector";

const OPTIONS = [
  { value: "all", label: "Tất cả" },
  { value: "depot-1", label: "Cửa hàng A" },
  { value: "depot-2", label: "Cửa hàng B" },
];

describe("StoreSelector", () => {
  it("renders with aria-label", () => {
    render(<StoreSelector value="all" options={OPTIONS} onChange={vi.fn()} />);
    expect(screen.getByLabelText(/chọn cửa hàng/i)).toBeInTheDocument();
  });

  it("renders all options", () => {
    render(<StoreSelector value="all" options={OPTIONS} onChange={vi.fn()} />);
    // Options should be in the select element
    OPTIONS.forEach((opt) => {
      expect(screen.getByText(opt.label)).toBeInTheDocument();
    });
  });

  it("shows current value", () => {
    render(<StoreSelector value="depot-1" options={OPTIONS} onChange={vi.fn()} />);
    const select = screen.getByRole("combobox");
    expect((select as HTMLSelectElement).value).toBe("depot-1");
  });

  it("calls onChange when option is selected", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StoreSelector value="all" options={OPTIONS} onChange={onChange} />);
    const select = screen.getByRole("combobox");
    await user.selectOptions(select, "depot-1");
    expect(onChange).toHaveBeenCalledWith("depot-1");
  });

  it("is disabled when disabled prop is true", () => {
    render(<StoreSelector value="all" options={OPTIONS} onChange={vi.fn()} disabled />);
    expect(screen.getByRole("combobox")).toBeDisabled();
  });
});
