import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import { server } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";
import { TopBar } from "@/components/layout/top-bar";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("TopBar", () => {
  it("renders the store selector", () => {
    renderWithProviders(<TopBar />);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("renders with aria-label on store selector", () => {
    renderWithProviders(<TopBar />);
    expect(screen.getByLabelText(/chọn cửa hàng/i)).toBeInTheDocument();
  });
});
