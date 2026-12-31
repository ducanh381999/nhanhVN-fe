/**
 * FavoriteStar (BR-148, AC-023-44, 46, 48, 52): a button named "Đánh dấu bộ lọc hay dùng: <field>" that
 * exposes whether it is pressed and toggles with Enter and Space; a disabled, unmarked field's star is
 * aria-disabled and does nothing; the star is disabled while the favorites are not available.
 */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders as render, screen } from "../test-utils/render";
import { FavoriteStar, type FavoriteStarProps } from "@/features/orders/FavoriteStar";

function setup(props: Partial<FavoriteStarProps> = {}) {
  const onToggle = vi.fn();
  render(<FavoriteStar label="Danh mục" marked={false} onToggle={onToggle} {...props} />);
  return { onToggle, star: screen.getByRole("button", { name: "Đánh dấu bộ lọc hay dùng: Danh mục" }) };
}

describe("name and state (AC-023-52)", () => {
  it("is a button named by the field, not pressed when the field is not marked", () => {
    const { star } = setup();
    expect(star.tagName).toBe("BUTTON");
    expect(star).toHaveAttribute("type", "button");
    expect(star).toHaveAttribute("aria-pressed", "false");
  });

  it("is pressed when the field is marked", () => {
    const { star } = setup({ marked: true });
    expect(star).toHaveAttribute("aria-pressed", "true");
  });

  it("shows a filled star for a marked field and an empty one for the other, so colour is not the only signal (AC-023-44)", () => {
    const { star, onToggle } = setup({ marked: true });
    expect(star.querySelector("svg")).toHaveClass("fill-current");
    expect(onToggle).not.toHaveBeenCalled();
    render(<FavoriteStar label="Ghi chú" marked={false} onToggle={() => {}} />);
    const other = screen.getByRole("button", { name: "Đánh dấu bộ lọc hay dùng: Ghi chú" });
    expect(other.querySelector("svg")).not.toHaveClass("fill-current");
  });

  it("hides the icon from assistive technology", () => {
    const { star } = setup();
    expect(star.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("toggling", () => {
  it("toggles with a click", async () => {
    const { star, onToggle } = setup();
    await userEvent.click(star);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("toggles with Enter when reached by keyboard (AC-023-52)", async () => {
    const { star, onToggle } = setup();
    await userEvent.tab();
    expect(star).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("toggles with Space when reached by keyboard (AC-023-52)", async () => {
    const { star, onToggle } = setup({ marked: true });
    await userEvent.tab();
    expect(star).toHaveFocus();
    await userEvent.keyboard(" ");
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("is not a submit button: a press does not submit the form around it", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <FavoriteStar label="Danh mục" marked={false} onToggle={() => {}} />
      </form>,
    );
    await userEvent.click(screen.getByRole("button"));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("a disabled, unmarked field (AC-023-48)", () => {
  it("is aria-disabled with the hint, stays reachable by keyboard and does nothing when pressed", async () => {
    const { star, onToggle } = setup({ unsupported: true });
    expect(star).toHaveAttribute("aria-disabled", "true");
    expect(star).toHaveAttribute("title", "Chưa hỗ trợ");
    expect(star).toBeEnabled();
    await userEvent.tab();
    expect(star).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await userEvent.click(star);
    expect(onToggle).not.toHaveBeenCalled();
    expect(star).toHaveAttribute("aria-pressed", "false");
  });

  it("has no aria-disabled and no hint on an ordinary star", () => {
    const { star } = setup();
    expect(star).not.toHaveAttribute("aria-disabled");
    expect(star).not.toHaveAttribute("title");
  });
});

describe("favorites not available", () => {
  it("is disabled, so it takes no focus and no press", async () => {
    const { star, onToggle } = setup({ unavailable: true });
    expect(star).toBeDisabled();
    await userEvent.click(star);
    expect(onToggle).not.toHaveBeenCalled();
  });
});

describe("busy", () => {
  it("marks the button busy but keeps it enabled, so focus is not lost while the call runs", () => {
    const { star } = setup({ busy: true, marked: true });
    expect(star).toHaveAttribute("aria-busy", "true");
    expect(star).toBeEnabled();
  });

  it("has no aria-busy otherwise", () => {
    const { star } = setup();
    expect(star).not.toHaveAttribute("aria-busy");
  });
});
