import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

afterEach(cleanup);
import { Pagination } from "@/components/ui/pagination";

describe("Pagination", () => {
  const defaultProps = {
    page: 1,
    pageSize: 20,
    totalCount: 100,
    onPageChange: vi.fn(),
  };

  it("renders nothing when totalCount is 0", () => {
    const { container } = render(
      <Pagination {...defaultProps} totalCount={0} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders navigation with aria-label", () => {
    render(<Pagination {...defaultProps} />);
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });

  it("disables previous button on first page", () => {
    render(<Pagination {...defaultProps} page={1} />);
    const prevBtn = screen.getByRole("button", { name: /trang trước|previous/i });
    expect(prevBtn).toBeDisabled();
  });

  it("disables next button on last page", () => {
    render(<Pagination {...defaultProps} page={5} totalCount={100} pageSize={20} />);
    const nextBtn = screen.getByRole("button", { name: /trang sau|next/i });
    expect(nextBtn).toBeDisabled();
  });

  it("calls onPageChange with next page when next is clicked", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination {...defaultProps} page={1} onPageChange={onPageChange} />);
    const nextBtn = screen.getByRole("button", { name: /trang sau|next/i });
    await user.click(nextBtn);
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("calls onPageChange with prev page when previous is clicked", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination {...defaultProps} page={3} onPageChange={onPageChange} />);
    const prevBtn = screen.getByRole("button", { name: /trang trước|previous/i });
    await user.click(prevBtn);
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("shows current page info", () => {
    render(<Pagination {...defaultProps} page={2} />);
    expect(screen.getByText(/2/)).toBeInTheDocument();
  });
});
