/**
 * T-289 R-2 (F-194, AC-007-15, AC-007-22): the shared `Select` takes optional `id`,
 * `aria-describedby` and `aria-invalid`. Without them nothing changes for its other consumers.
 */
import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { Select } from "@/components/ui/select";

afterEach(cleanup);

const OPTIONS = [
  { value: "a", label: "Một" },
  { value: "b", label: "Hai" },
];

describe("Select id, aria-describedby and aria-invalid", () => {
  it("uses the given id, so a label with htmlFor names the select", () => {
    render(
      <>
        <label htmlFor="loai">Loại</label>
        <Select id="loai" options={OPTIONS} />
      </>,
    );
    const select = screen.getByLabelText("Loại", { selector: "input, select" });
    expect(select).toHaveAttribute("id", "loai");
    expect(screen.getByRole("combobox", { name: "Loại" })).toBe(select);
  });

  it("focuses the select when its label is clicked", async () => {
    const user = userEvent.setup();
    render(
      <>
        <label htmlFor="loai">Loại</label>
        <Select id="loai" options={OPTIONS} />
      </>,
    );
    await user.click(screen.getByText("Loại"));
    expect(screen.getByRole("combobox", { name: "Loại" })).toHaveFocus();
  });

  it("keeps a generated id when none is given", () => {
    render(<Select aria-label="Chọn" options={OPTIONS} />);
    expect(screen.getByRole("combobox", { name: "Chọn" }).id).not.toBe("");
  });

  it("gives two selects without an id two different ids", () => {
    render(
      <>
        <Select aria-label="Một" options={OPTIONS} />
        <Select aria-label="Hai" options={OPTIONS} />
      </>,
    );
    expect(screen.getByRole("combobox", { name: "Một" }).id).not.toBe(
      screen.getByRole("combobox", { name: "Hai" }).id,
    );
  });

  it("passes aria-describedby to the select, so the note is its description", () => {
    render(
      <>
        <Select aria-label="Cửa hàng" aria-describedby="ghi-chu" options={OPTIONS} />
        <p id="ghi-chu">Không tải được danh sách.</p>
      </>,
    );
    const select = screen.getByRole("combobox", { name: "Cửa hàng" });
    expect(select).toHaveAttribute("aria-describedby", "ghi-chu");
    expect(select).toHaveAccessibleDescription("Không tải được danh sách.");
  });

  it("passes aria-invalid to the select", () => {
    render(<Select aria-label="Loại" aria-invalid="true" options={OPTIONS} />);
    expect(screen.getByRole("combobox", { name: "Loại" })).toHaveAttribute("aria-invalid", "true");
  });

  it("sets none of the three attributes when they are not given", () => {
    render(<Select aria-label="Loại" options={OPTIONS} />);
    const select = screen.getByRole("combobox", { name: "Loại" });
    expect(select).not.toHaveAttribute("aria-invalid");
    expect(select).not.toHaveAttribute("aria-describedby");
  });

  it("still names the select by aria-label alongside the new props", () => {
    render(<Select id="x" aria-label="Điều kiện" aria-describedby="y" aria-invalid options={OPTIONS} />);
    expect(screen.getByRole("combobox", { name: "Điều kiện" })).toHaveAttribute("id", "x");
  });
});
