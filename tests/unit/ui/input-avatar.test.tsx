/** T-278: Avatar role (F-171) and Input ref and type (F-172). */
import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React, { createRef } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";

afterEach(cleanup);

describe("Avatar", () => {
  it("exposes the initials variant as an image with the name", () => {
    render(<Avatar name="Nguyen Van A" />);
    expect(screen.getByRole("img", { name: "Nguyen Van A" })).toBeInTheDocument();
  });

  it("exposes the image variant by its alt and puts no aria-label on the wrapper", () => {
    const { container } = render(<Avatar name="Tran B" src="/a.png" />);
    expect(screen.getByRole("img", { name: "Tran B" })).toBeInTheDocument();
    expect(container.querySelector("span[aria-label]")).toBeNull();
  });

  it("gives every element with aria-label a role that allows it", () => {
    const { container } = render(
      <>
        <Avatar name="A B" />
        <Avatar name="C D" src="/c.png" />
      </>,
    );
    container.querySelectorAll("[aria-label]").forEach((el) => {
      expect(el.getAttribute("role")).toBe("img");
    });
  });
});

describe("Input", () => {
  it("forwards the ref to the input element", () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input ref={ref} aria-label="Tên" />);
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
    expect(ref.current).toBe(screen.getByLabelText("Tên"));
  });

  it("renders a password field", () => {
    render(<Input type="password" aria-label="Mật khẩu" />);
    expect(screen.getByLabelText("Mật khẩu")).toHaveAttribute("type", "password");
  });

  it("defaults to type text", () => {
    render(<Input aria-label="Ten" />);
    expect(screen.getByLabelText("Ten")).toHaveAttribute("type", "text");
  });
});
