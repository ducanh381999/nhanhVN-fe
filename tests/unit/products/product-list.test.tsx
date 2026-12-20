/**
 * Tests for SCR-005 Product List (ProductTable, ProductListScreen).
 * §H test suite: HO-062 §H / HO-121 F-113.
 * Uses typed fixtures — no `as any` casts (G5 F-49).
 * Loading test expects exactly 5 skeleton rows (G5 F-51).
 * Uses within(row) for row-scoped assertions (G5 F-45, F-50).
 */
import { describe, it, expect, vi } from "vitest";
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server, setupMswLifecycle } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";

setupMswLifecycle();
import { ProductTable } from "@/features/products/ProductTable";
import { ProductListScreen } from "@/features/products/ProductListScreen";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import type { ProductListItem } from "@/features/products/types";
import type { ApiError } from "@/lib/api/client";
import React from "react";

// Depot ID for Tây Sơn (from MSW fixture)
const DEPOT_TAY_SON = "0193b8a4-0000-7000-8000-000000000001";

// --- Typed fixtures (F-49: no `as any`) ---
const makeProduct = (overrides: Partial<ProductListItem> = {}): ProductListItem => ({
  id: "prod-001",
  code: "SKU-001",
  name: "Áo thun basic",
  barcode: "1234567890",
  imageUrl: null,
  imageFileId: null,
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

// Discriminating fixtures (F-49)
const PRODUCT_NORMAL = makeProduct({ id: "prod-001", code: "SKU-001", name: "Áo thun basic", qtyAvailable: 10, isActive: true, brandName: "NhãnA" });
const PRODUCT_OUT_OF_STOCK = makeProduct({ id: "prod-002", code: "SKU-002", name: "Quần jeans hết hàng", qtyAvailable: 0, isActive: true });
const PRODUCT_NO_BRAND = makeProduct({ id: "prod-003", code: "SKU-003", name: "Giày không nhãn", brandName: null });
const PRODUCT_INACTIVE = makeProduct({ id: "prod-004", code: "SKU-004", name: "Áo cũ dừng kinh doanh", isActive: false });

// Helper: ProductListScreen with an accessible depot selector for context changes
function ProductListWithSelector(): React.JSX.Element {
  const { depotId, setDepotId, depots } = useDepotFilter();
  return (
    <>
      <select
        aria-label="Test depot selector"
        value={depotId ?? ""}
        onChange={(e) => setDepotId(e.target.value || null)}
      >
        <option value="">Tất cả cửa hàng</option>
        {depots.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
      <ProductListScreen />
    </>
  );
}

// ─── ProductTable unit tests ───────────────────────────────────────────────

describe("ProductTable — loading state (F-51)", () => {
  it("renders exactly 5 skeleton rows", () => {
    render_loading();
    const rows = screen.getAllByRole("row");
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
    <ProductTable status="loading" items={[]} error={null} onRetry={vi.fn()} />,
  );
}

describe("ProductTable — empty state", () => {
  it("shows empty state message", () => {
    renderWithProviders(
      <ProductTable status="success" items={[]} error={null} onRetry={vi.fn()} />,
    );
    expect(screen.getByText(/không tìm thấy sản phẩm/i)).toBeInTheDocument();
  });
});

describe("ProductTable — error state", () => {
  it("shows error message and retry button", () => {
    const error = {
      status: 500,
      message: "Internal Server Error",
      problem: null,
      body: null,
    } as unknown as ApiError;
    renderWithProviders(
      <ProductTable status="error" items={[]} error={error} onRetry={vi.fn()} />,
    );
    expect(screen.getByText(/không tải được/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /thử lại/i })).toBeInTheDocument();
  });

  it("calls onRetry when retry button clicked", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const error = {
      status: 500,
      message: "err",
      problem: null,
      body: null,
    } as unknown as ApiError;
    renderWithProviders(
      <ProductTable status="error" items={[]} error={error} onRetry={onRetry} />,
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
      />,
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
      />,
    );
    const rows = screen.getAllByRole("row");
    const dataRow = rows.find((r) => within(r).queryByText(PRODUCT_OUT_OF_STOCK.code) !== null);
    expect(dataRow).toBeTruthy();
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
      />,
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
      />,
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
      />,
    );
    const cells = screen.getAllByRole("cell");
    cells.forEach((cell) => {
      expect(cell).not.toHaveAttribute("aria-label");
    });
  });

  it("BUG-009: out-of-stock badge uses sr-only span pattern (F-114)", () => {
    // F-114: Badge uses <span class="sr-only">Hết hàng: </span>{qty} pattern.
    // No aria-label on the badge; accessible via sr-only text.
    renderWithProviders(
      <ProductTable
        status="success"
        items={[PRODUCT_OUT_OF_STOCK]}
        error={null}
        onRetry={vi.fn()}
      />,
    );
    const rows = screen.getAllByRole("row");
    const dataRow = rows.find((r) => within(r).queryByText(PRODUCT_OUT_OF_STOCK.code) !== null);
    expect(dataRow).toBeTruthy();
    // The sr-only span is the accessible prefix inside the out-of-stock badge.
    const srLabel = dataRow!.querySelector(".sr-only");
    expect(srLabel).not.toBeNull();
    expect(srLabel).toHaveTextContent(/Hết hàng/);
  });

  it("discriminating test: negative qtyAvailable shows 'Hết hàng' sr-only and the negative value — uses within(row) (F-125)", () => {
    const PRODUCT_NEG_STOCK = makeProduct({ id: "prod-005", code: "SKU-005", name: "Hàng âm kho", qtyAvailable: -3, isActive: true });

    renderWithProviders(
      <ProductTable
        status="success"
        items={[PRODUCT_NEG_STOCK, PRODUCT_NORMAL]}
        error={null}
        onRetry={vi.fn()}
      />,
    );

    const rows = screen.getAllByRole("row");

    // Negative-stock row: has sr-only "Hết hàng" and shows "-3"
    const negRow = rows.find((r) => within(r).queryByText(PRODUCT_NEG_STOCK.code) !== null);
    expect(negRow).toBeTruthy();
    const negSrLabel = negRow!.querySelector(".sr-only");
    expect(negSrLabel).not.toBeNull();
    expect(negSrLabel).toHaveTextContent(/Hết hàng/);
    expect(within(negRow!).getByText("-3")).toBeInTheDocument();

    // In-stock row (qtyAvailable: 10) has NO "Hết hàng" sr-only label
    const normalRow = rows.find((r) => within(r).queryByText(PRODUCT_NORMAL.code) !== null);
    expect(normalRow).toBeTruthy();
    expect(normalRow!.querySelector(".sr-only")).toBeNull();
  });
});

// ─── ProductListScreen §H integration tests ───────────────────────────────

describe("ProductListScreen §H (AC-SCR005, AC-US014)", () => {
  // Loading skeleton
  it("loading skeleton shows aria-busy=true before data (AC-SCR005)", () => {
    renderWithProviders(<ProductListScreen />);
    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
  });

  // Columns with formatted VND (AC-SCR005-1, AC-US014-1)
  it("renders all column headers and formatted VND prices (AC-SCR005-1, AC-US014-1)", async () => {
    renderWithProviders(<ProductListScreen />);
    // Columns appear immediately (header always rendered)
    expect(screen.getByRole("columnheader", { name: "Mã" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Tên" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Thương hiệu" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Tồn" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Giá vốn" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Giá bán" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Trạng thái" })).toBeInTheDocument();

    // Wait for data and verify VND formatting
    // Product at index 0: costPrice=51000, sellPrice=81500 (from makeProduct(1))
    await waitFor(() => {
      expect(screen.getByText("SKU-001")).toBeInTheDocument();
    });
    // VND formatted (vi-VN with dot thousands separator and NBSP + ₫)
    expect(screen.getByText(/51[ \s.]?000/)).toBeInTheDocument();
  });

  // brandName null → "—"
  it("brandName null renders '—'", async () => {
    renderWithProviders(<ProductListScreen />);
    // Product at index 2 (SKU-003) has brandName: null
    await waitFor(() => {
      const rows = screen.getAllByRole("row");
      const noNameRow = rows.find((r) => within(r).queryByText("SKU-003") !== null);
      expect(noNameRow).toBeTruthy();
      expect(within(noNameRow!).getByText("—")).toBeInTheDocument();
    });
  });

  // qtyAvailable 0 → error badge "Hết hàng" label (AC-SCR005-3)
  it("qtyAvailable 0 → error badge with sr-only 'Hết hàng:' label (AC-SCR005-3)", async () => {
    renderWithProviders(<ProductListScreen />);
    // Product at index 0 (SKU-001) has qtyAvailable: 0 per MSW fixture
    await waitFor(() => {
      const rows = screen.getAllByRole("row");
      const oosRow = rows.find((r) => within(r).queryByText("SKU-001") !== null);
      expect(oosRow).toBeTruthy();
      // sr-only span is the accessible prefix inside the out-of-stock badge
      const srLabel = oosRow!.querySelector(".sr-only");
      expect(srLabel).not.toBeNull();
      expect(srLabel).toHaveTextContent(/Hết hàng/);
    });
  });

  // Search submit sends `q` trimmed and resets to page 1 (AC-SCR005-2)
  it("search submit sends trimmed q and resets to page 1 (AC-SCR005-2)", async () => {
    const user = userEvent.setup();
    const capturedUrls: string[] = [];

    server.use(
      http.get("*/api/v1/products", ({ request }) => {
        capturedUrls.push(request.url);
        return HttpResponse.json({
          items: [],
          page: 1,
          pageSize: 20,
          totalCount: 0,
          depotId: null,
        });
      }),
    );

    renderWithProviders(<ProductListScreen />);

    // Wait for initial load
    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    capturedUrls.length = 0;

    // Type with extra whitespace and submit
    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "  test  ");
    await user.click(screen.getByRole("button", { name: "Tìm" }));

    // Verify trimmed q and page 1
    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    const url = new URL(capturedUrls[capturedUrls.length - 1]);
    expect(url.searchParams.get("q")).toBe("test");
    expect(url.searchParams.get("page")).toBe("1");
  });

  // Empty result → "Không tìm thấy sản phẩm"
  it("empty result shows 'Không tìm thấy sản phẩm'", async () => {
    server.use(
      http.get("*/api/v1/products", () =>
        HttpResponse.json({
          items: [],
          page: 1,
          pageSize: 20,
          totalCount: 0,
          depotId: null,
        }),
      ),
    );
    renderWithProviders(<ProductListScreen />);
    await waitFor(() => {
      expect(screen.getByText(/Không tìm thấy sản phẩm/)).toBeInTheDocument();
    });
  });

  // "Sau" requests page=2 (AC-SCR005-4)
  it("'Sau' button requests page 2 (AC-SCR005-4)", async () => {
    const user = userEvent.setup();
    // Default MSW handler has 25 products → pageSize 20 → 2 pages
    renderWithProviders(<ProductListScreen />);

    // Wait for page 1 to load
    await waitFor(() => {
      expect(screen.getByText("SKU-001")).toBeInTheDocument();
    });

    // Click next page button (aria-label="Trang sau")
    const nextBtn = screen.getByRole("button", { name: /trang sau/i });
    await user.click(nextBtn);

    // Page 2 has products from index 20..24 (SKU-021..SKU-025)
    await waitFor(() => {
      expect(screen.getByText("SKU-021")).toBeInTheDocument();
    });
  });

  // Selecting Tây Sơn re-requests and scope line shows "Tây Sơn" (AC-SCR005-5, AC-US014-3)
  it("selecting Tây Sơn re-requests with depotId and scope line shows 'Tây Sơn' (AC-SCR005-5, AC-US014-3)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ProductListWithSelector />);

    // Wait for depots to load
    await waitFor(() => {
      const sel = screen.getByLabelText("Test depot selector");
      expect(
        Array.from((sel as HTMLSelectElement).options).some(
          (o) => o.value === DEPOT_TAY_SON,
        ),
      ).toBe(true);
    });

    // Select Tây Sơn
    const testSel = screen.getByLabelText("Test depot selector");
    await user.selectOptions(testSel, DEPOT_TAY_SON);

    // Scope line shows "Tây Sơn"
    await waitFor(() => {
      const scopeLine = screen.getByText(/Tồn kho theo:/, { selector: "p" });
      expect(scopeLine).toHaveTextContent("Tây Sơn");
    });
  });

  // EP-007 500 → error message + "Thử lại" re-requests
  it("EP-007 500 → error message and 'Thử lại' triggers re-request", async () => {
    const user = userEvent.setup();
    let requestCount = 0;

    server.use(
      http.get("*/api/v1/products", () => {
        requestCount++;
        return new HttpResponse(null, { status: 500 });
      }),
    );

    renderWithProviders(<ProductListScreen />);

    await waitFor(() => {
      expect(screen.getByText(/Không tải được/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Thử lại/ })).toBeInTheDocument();
    });

    const before = requestCount;
    await user.click(screen.getByRole("button", { name: /Thử lại/ }));

    await waitFor(() => {
      expect(requestCount).toBeGreaterThan(before);
    });
  });

  // Page reset: changing depot after page 2 → next request uses page=1 (F-123)
  it("page reset: changing depot after page 2 resets to page=1 (F-123)", async () => {
    const user = userEvent.setup();
    const capturedUrls: string[] = [];

    server.use(
      http.get("*/api/v1/products", ({ request }) => {
        capturedUrls.push(request.url);
        return HttpResponse.json({
          items: [],
          page: parseInt(new URL(request.url).searchParams.get("page") ?? "1", 10),
          pageSize: 20,
          totalCount: 25, // 2 pages so "Sau" button is enabled
          depotId: null,
        });
      }),
    );

    renderWithProviders(<ProductListWithSelector />);

    // Wait for initial load (page 1)
    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));

    // "Sau" button is enabled when totalCount > pageSize
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /trang sau/i })).not.toBeDisabled();
    });
    capturedUrls.length = 0;

    // Go to page 2
    await user.click(screen.getByRole("button", { name: /trang sau/i }));
    await waitFor(() => {
      expect(capturedUrls.some((url) => new URL(url).searchParams.get("page") === "2")).toBe(true);
    });

    // Wait for depots to load in the test selector
    await waitFor(() => {
      const sel = screen.getByLabelText("Test depot selector");
      expect(
        Array.from((sel as HTMLSelectElement).options).some((o) => o.value === DEPOT_TAY_SON),
      ).toBe(true);
    });

    // Select Tây Sơn — depot changes so page should reset to 1
    capturedUrls.length = 0;
    await user.selectOptions(screen.getByLabelText("Test depot selector"), DEPOT_TAY_SON);
    await waitFor(() => capturedUrls.length > 0);

    // Select "Tất cả cửa hàng" (back to null) — another depot change → page stays 1
    capturedUrls.length = 0;
    await user.selectOptions(screen.getByLabelText("Test depot selector"), "");

    // Last EP-007 request must use page=1
    await waitFor(() => capturedUrls.length > 0);
    const lastUrl = new URL(capturedUrls[capturedUrls.length - 1]);
    expect(lastUrl.searchParams.get("page")).toBe("1");
  });

  // Category select sends categoryId
  it("category select sends categoryId to EP-007", async () => {
    const user = userEvent.setup();
    const capturedUrls: string[] = [];

    server.use(
      http.get("*/api/v1/products", ({ request }) => {
        capturedUrls.push(request.url);
        return HttpResponse.json({
          items: [],
          page: 1,
          pageSize: 20,
          totalCount: 0,
          depotId: null,
        });
      }),
    );

    renderWithProviders(<ProductListScreen />);

    // Wait for categories to load (not loading/error)
    await waitFor(() => {
      const catSelect = screen.getByRole("combobox", { name: "Danh mục" });
      expect(catSelect).not.toBeDisabled();
      // Options include the loaded categories
      expect(
        Array.from((catSelect as HTMLSelectElement).options).length,
      ).toBeGreaterThan(1);
    });
    capturedUrls.length = 0;

    // Select a category
    const catSelect = screen.getByRole("combobox", { name: "Danh mục" });
    await user.selectOptions(catSelect, "cat-001");

    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    const url = new URL(capturedUrls[capturedUrls.length - 1]);
    expect(url.searchParams.get("categoryId")).toBe("cat-001");
  });

  // Categories 500 → category select disabled, table still renders
  it("categories 500 → category select disabled, product table still renders", async () => {
    server.use(
      http.get("*/api/v1/categories", () => new HttpResponse(null, { status: 500 })),
    );

    renderWithProviders(<ProductListScreen />);

    await waitFor(() => {
      // Category select is disabled (error state renders "Không tải được" disabled select)
      const catSelect = screen.getByRole("combobox", { name: "Danh mục" });
      expect(catSelect).toBeDisabled();
      // Table still loads from EP-007
      const table = screen.getByRole("table");
      expect(table).not.toHaveAttribute("aria-busy", "true");
    });
  });
});
