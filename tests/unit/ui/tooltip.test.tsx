/**
 * REQ-007 AC-007-21: Tooltip on Radix - opens on focus and hover, Escape dismisses,
 * linked to its trigger by aria-describedby.
 */
import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { Tooltip, TooltipProvider } from "@/components/ui/tooltip";

afterEach(cleanup);

function Host() {
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip content="Gợi ý">
        <button>Mục</button>
      </Tooltip>
    </TooltipProvider>
  );
}

describe("Tooltip", () => {
  it("is hidden until the trigger is focused, then shows and links by aria-describedby", async () => {
    render(<Host />);
    expect(screen.queryByRole("tooltip")).toBeNull();

    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Mục" })).toHaveFocus();
    const tip = await screen.findByRole("tooltip");
    expect(tip).toHaveTextContent("Gợi ý");
    const button = screen.getByRole("button", { name: "Mục" });
    expect(button.getAttribute("aria-describedby")).toBe(tip.id);
    expect(button.parentElement?.hasAttribute("aria-describedby")).toBe(false);
  });

  it("keeps the wrapper as trigger for a disabled or non-element child", async () => {
    render(
      <TooltipProvider delayDuration={0}>
        <Tooltip content="Gợi ý">
          <button disabled>Tắt</button>
        </Tooltip>
      </TooltipProvider>,
    );
    const button = screen.getByRole("button", { name: "Tắt" });
    expect(button).not.toHaveAttribute("aria-describedby");
    await userEvent.hover(button.parentElement!);
    const tip = await screen.findByRole("tooltip");
    expect(button.parentElement?.getAttribute("aria-describedby")).toBe(tip.id);
  });

  it("applies className to the single child element, as it does to the wrapper span (F-166)", () => {
    render(
      <TooltipProvider delayDuration={0}>
        <Tooltip content="Gợi ý" className="ml-2">
          <button className="px-3">Mục</button>
        </Tooltip>
      </TooltipProvider>,
    );
    const button = screen.getByRole("button", { name: "Mục" });
    expect(button).toHaveClass("ml-2", "px-3");
  });

  it("applies className to the wrapper span when the child is disabled", () => {
    render(
      <TooltipProvider delayDuration={0}>
        <Tooltip content="Gợi ý" className="ml-2">
          <button disabled>Tắt</button>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(screen.getByRole("button", { name: "Tắt" }).parentElement).toHaveClass("ml-2");
  });

  it("shows on hover and hides when the pointer leaves", async () => {
    render(<Host />);
    const button = screen.getByRole("button", { name: "Mục" });
    await userEvent.hover(button);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Gợi ý");
    await userEvent.unhover(button);
    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
  });

  it("dismisses on Escape while the trigger keeps focus", async () => {
    render(<Host />);
    await userEvent.tab();
    await screen.findByRole("tooltip");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
    expect(screen.getByRole("button", { name: "Mục" })).toHaveFocus();
  });
});
