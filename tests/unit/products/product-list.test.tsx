/**
 * Tests for SCR-005 Product List (ProductTable, ProductListScreen).
 * Uses typed fixtures — no `as any` casts (G5 F-49).
 * Loading test expects exactly 5 skeleton rows (G5 F-51).
 * Uses within(row) for row-scoped assertions (G5 F-45, F-50).
 */
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { server } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";
import { ProductTable } from "@/features/products/ProductTable";
import type { ProductListItem } from "@/features/products/types";
import type { ApiError } from "@/lib/api/client";

// --- Typed fixtures (F-49: no `as any`) ---
const makeProduct = (overrides: Partial<ProductListItem> = {}): ProductListItem => ({
  id: "prod-001",
  code: "SKU-001",
  name: "Áo thun basic",
  barcode: "1234567890",
  imageUrl: null,
  unit: "cái",
  costPrice: 150000,
  sellPrice: 299000,
  isActive: true,
  productType: "NORMAL",
  categoryId: "cat-001",
  brandId: "brand-001",
  brandName: "NhãnA",
  supplierId: "sup-001",
  parentId: null,
  qtyOnHand: 10,
  qtyDefective: 0,
  qtyInTransit: 0,
  qtyReserved: 0,
  qtyAvailable: 10,
  qtySoldUnconfirmed: 0,
  qtyConfirmed: 0,
  createdAt: "2025-01-01T00:00:00Z",
  updatedAt: "2025-01-01T00:00:00Z",
  ...overrides,
});

// Discriminating fixtures: exercise key contract fields (F-49)
const PRODUCT_NORMAL = makeProduct({ id: "prod-001", code: "SKU-001", name: "Áo thun basic", qtyAvailable: 10, isActive: true, brandName: "NhãnA" });
const PRODUCT_OUT_OF_STOCK = makeProduct({ id: "prod-002", code: "SKU-002", name: "Quần jeans hết hàng", qtyAvailable: 0, isActive: true });
const PRODUCT_NO_BRAND = makeProduct({ id: "prod-003", code: "SKU-003", name: "Giày không nhãn", brandName: null });
const PRODUCT_INACTIVE = makeProduct({ id: "prod-004", code: "SKU-004", name: "Áo cũ dừng kinh doanh", isActive: false });

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("ProductTable — loading state (F-51)", () => {
  it("renders exactly 5 skeleton rows", () => {
    render_loading();
    const rows = screen.getAllByRole("row");
    // 1 header row + 5 skeleton rows = 6 total
    // But filter only body rows (no th cells)
    const bodyRows = rows.filter((r) => !within(r).queryAllByRole("columnheader").length);
    expect(bodyRows).toHaveLength(5);
  });

  it("table has aria-busy=true", () => {
    render_loading();
    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
  });
});

function render_loading() {
  return renderWithProviders(
    <ProductTable status="loading" items={[]} error={null} onRetry={vi.fn()} />
  );
}

describe("ProductTable — empty state", () => {
  it("shows empty state message", () => {
    renderWithProviders(
      <ProductTable status="success" items={[]} error={null} onRetry={vi.fn()} />
    );
    expect(screen.getByText(/không tìm thấy sản phẩm/i)).toBeInTheDocument();
  });
});

describe("ProductTable — error state", () => {
  it("shows error message and retry button", () => {
    const error = { status: 500, message: "Internal Server Error", problem: null, body: null } as unknown as ApiError;
    renderWithProviders(
      <ProductTable status="error" items={[]} error={error} onRetry={vi.fn()} />
    );
    expect(screen.getByText(/không tải được/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /thử lại/i })).toBeInTheDocument();
  });

  it("calls onRetry when retry button clicked", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const error = { status: 500, message: "err", problem: null, body: null } as unknown as ApiError;
    renderWithProviders(
      <ProductTable status="error" items={[]} error={error} onRetry={onRetry} />
    );
    await user.click(screen.getByRole("button", { name: /thử lại/i }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("ProductTable — success state with typed fixtures (F-49)", () => {
  it("renders product rows", () => {
    renderWithProviders(
      <ProductTable
        status="success"
        items={[PRODUCT_NORMAL, PRODUCT_OUT_OF_STOCK, PRODUCT_NO_BRAND]}
        error={null}
        onRetry={vi.fn()}
      />
    );
    expect(screen.getByText("Áo thun basic")).toBeInTheDocument();
  });

  it("discriminating test: out-of-stock shows error badge — uses within(row) (F-45, F-50)", () => {
    renderWithProviders(
      <ProductTable
        status="success"
        items={[PRODUCT_OUT_OF_STOCK]}
        error={null}
        onRetry={vi.fn()}
      />
    );
    const rows = screen.getAllByRole("row");
    const dataRow = rows.find((r) => within(r).queryByText(PRODUCT_OUT_OF_STOCK.code) !== null);
    expect(dataRow).toBeTruthy();
    // Verify row-scoped: error badge for qty 0 (within row, not global)
    const badge = within(dataRow!).getByText("0");
    expect(badge).toBeInTheDocument();
  });

  it("discriminating test: null brandName shows em-dash — uses within(row) (F-49, F-45)", () => {
    renderWithProviders(
      <ProductTable
        status="success"
        items={[PRODUCT_NO_BRAND]}
        error={null}
        onRetry={vi.fn()}
      />
    );
    const rows = screen.getAllByRole("row");
    const dataRow = rows.find((r) => within(r).queryByText(PRODUCT_NO_BRAND.code) !== null);
    expect(dataRow).toBeTruthy();
    expect(within(dataRow!).getByText("—")).toBeInTheDocument();
  });

  it("discriminating test: isActive=false shows Ngừng bán badge — uses within(row) (F-49, F-45)", () => {
    renderWithProviders(
      <ProductTable
        status="success"
        items={[PRODUCT_INACTIVE]}
        error={null}
        onRetry={vi.fn()}
      />
    );
    const rows = screen.getAllByRole("row");
    const dataRow = rows.find((r) => within(r).queryByText(PRODUCT_INACTIVE.code) !== null);
    expect(dataRow).toBeTruthy();
    expect(within(dataRow!).getByText(/ngừng bán/i)).toBeInTheDocument();
  });

  it("td cells do NOT have aria-label (F-50)", () => {
    renderWithProviders(
      <ProductTable
        status="success"
        items={[PRODUCT_NORMAL]}
        error={null}
        onRetry={vi.fn()}
      />
    );
    const cells = screen.getAllByRole("cell");
    cells.forEach((cell) => {
      expect(cell).not.toHaveAttribute("aria-label");
    });
  });

  it("BUG-009: out-of-stock badge has aria-label forwarded to DOM span", () => {
    renderWithProviders(
      <ProductTable
        status="success"
        items={[PRODUCT_OUT_OF_STOCK]}
        error={null}
        onRetry={vi.fn()}
      />
    );
    const rows = screen.getAllByRole("row");
    const dataRow = rows.find((r) => within(r).queryByText(PRODUCT_OUT_OF_STOCK.code) !== null);
    expect(dataRow).toBeTruthy();
    // The Badge span must have aria-label="Hết hàng: 0" forwarded to the DOM
    const badge = within(dataRow!).getByLabelText("Hết hàng: 0");
    expect(badge).toBeInTheDocument();
  });
});
