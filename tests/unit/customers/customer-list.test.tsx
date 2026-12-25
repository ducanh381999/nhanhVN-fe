/**
 * Tests for the Customers feature:
 * CustomerListScreen (SCR-017), CustomerForm (SCR-018), CustomerDetailPanel (SCR-019).
 * AC-017-1..22 (frontend-testable subset).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server, setupMswLifecycle } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";
import React from "react";

setupMswLifecycle();

// Module-level mock for next/navigation
const mockPush = vi.fn();
const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: vi.fn() }),
  useParams: () => ({ id: "cust-001" }),
}));

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
});

import { CustomerListScreen } from "@/features/customers/CustomerListScreen";
import { CustomerForm } from "@/features/customers/CustomerForm";
import { CustomerDetailPanel } from "@/features/customers/CustomerDetailPanel";
import type { CustomerDetail } from "@/features/customers/types";

// ── Typed fixtures ────────────────────────────────────────────────────────────

const NULL_STATS = {
  invoiceCount: null,
  points: null,
  purchaseDays: null,
  totalAmount: null,
  totalProducts: null,
  firstPurchaseDate: null,
  lastPurchaseDate: null,
};

const makeCustomerDetail = (
  overrides: Partial<CustomerDetail> = {},
): CustomerDetail => ({
  id: "cust-001",
  code: "KH00001",
  name: "Nguyễn Thị Lan",
  phone: "0982791186",
  type: "retail",
  level: null,
  groupId: "grp-001",
  groupName: "KHÁCH LẺ",
  cardCode: null,
  email: "lan@example.com",
  dateOfBirth: "1995-04-12",
  gender: "female",
  province3: "Hà Nội",
  district3: "Cầu Giấy",
  ward3: "Dịch Vọng",
  province2: null,
  ward2: null,
  address: "12 Trần Thái Tông",
  facebook: null,
  referrerId: null,
  referrerCode: null,
  referrerName: null,
  salespersonId: null,
  salespersonName: null,
  companyName: null,
  taxCode: null,
  companyAddress: null,
  idCard: "038095123456",
  note: null,
  tags: ["VIP"],
  stats: { ...NULL_STATS },
  createdAt: "2026-11-01T03:00:00.000Z",
  updatedAt: "2026-11-01T03:00:00.000Z",
  ...overrides,
});

// ─── CustomerListScreen ───────────────────────────────────────────────────────

describe("CustomerListScreen — loading state (AC-017-1)", () => {
  it("shows loading skeleton with aria-busy=true before data", () => {
    renderWithProviders(<CustomerListScreen />);
    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
  });
});

describe("CustomerListScreen — success state (AC-017-1)", () => {
  it("renders column headers", async () => {
    renderWithProviders(<CustomerListScreen />);
    await waitFor(() => {
      expect(screen.getByRole("columnheader", { name: /mã kh/i })).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: /khách hàng/i })).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: /loại/i })).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: /số điện thoại/i })).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: /nhóm/i })).toBeInTheDocument();
    });
  });

  it("renders customer rows from MSW fixture", async () => {
    renderWithProviders(<CustomerListScreen />);
    await waitFor(() => {
      expect(screen.getByText("Nguyễn Thị Lan")).toBeInTheDocument();
      expect(screen.getByText("Trần Văn Hùng")).toBeInTheDocument();
      expect(screen.getByText("Lê Thị Hoa")).toBeInTheDocument();
    });
  });

  it("renders '—' for null stats fields (AC-017-20)", async () => {
    renderWithProviders(<CustomerListScreen />);
    await waitFor(() => {
      // All 5 customers × 3 null stats columns = many em-dashes
      const dashes = screen.getAllByText("—");
      expect(dashes.length).toBeGreaterThan(0);
    });
  });

  it("displays customer code in the row", async () => {
    renderWithProviders(<CustomerListScreen />);
    await waitFor(() => {
      expect(screen.getAllByText("KH00001")[0]).toBeInTheDocument();
    });
  });
});

describe("CustomerListScreen — empty state", () => {
  it("shows empty state when no customers match", async () => {
    server.use(
      http.get("*/api/v1/customers", () =>
        HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0 }),
      ),
    );
    renderWithProviders(<CustomerListScreen />);
    await waitFor(() => {
      expect(screen.getByText(/Không tìm thấy khách hàng/i)).toBeInTheDocument();
    });
  });
});

describe("CustomerListScreen — error state", () => {
  it("shows error message and retry button on API failure", async () => {
    server.use(
      http.get("*/api/v1/customers", () => new HttpResponse(null, { status: 500 })),
    );
    renderWithProviders(<CustomerListScreen />);
    await waitFor(() => {
      expect(screen.getByText(/Không tải được danh sách khách hàng/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /thử lại/i })).toBeInTheDocument();
    });
  });
});

describe("CustomerListScreen — search and filter (AC-017-2..5)", () => {
  it("Lọc button sends the search query to the API (AC-017-4)", async () => {
    const user = userEvent.setup();
    const capturedUrls: string[] = [];

    server.use(
      http.get("*/api/v1/customers", ({ request }) => {
        capturedUrls.push(request.url);
        return HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0 });
      }),
    );

    renderWithProviders(<CustomerListScreen />);
    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    capturedUrls.length = 0;

    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "Lan");
    await user.click(screen.getByRole("button", { name: /lọc/i }));

    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    const url = new URL(capturedUrls[capturedUrls.length - 1]);
    expect(url.searchParams.get("q")).toBe("Lan");
  });

  it("type dropdown sends type param to the API (AC-017-5)", async () => {
    const user = userEvent.setup();
    const capturedUrls: string[] = [];

    server.use(
      http.get("*/api/v1/customers", ({ request }) => {
        capturedUrls.push(request.url);
        return HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0 });
      }),
    );

    renderWithProviders(<CustomerListScreen />);
    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    capturedUrls.length = 0;

    const typeSelect = screen.getByRole("combobox", { name: /loại khách/i });
    await user.selectOptions(typeSelect, "retail");

    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    const url = new URL(capturedUrls[capturedUrls.length - 1]);
    expect(url.searchParams.get("type")).toBe("retail");
  });

  it("group dropdown sends groupId param to the API (AC-017-6)", async () => {
    const user = userEvent.setup();
    const capturedUrls: string[] = [];

    server.use(
      http.get("*/api/v1/customers", ({ request }) => {
        capturedUrls.push(request.url);
        return HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0 });
      }),
    );

    renderWithProviders(<CustomerListScreen />);
    // Wait for groups to load
    await waitFor(() => {
      const sel = screen.getByRole("combobox", { name: /nhóm khách hàng/i });
      expect(Array.from((sel as HTMLSelectElement).options).length).toBeGreaterThan(1);
    });
    capturedUrls.length = 0;

    const groupSelect = screen.getByRole("combobox", { name: /nhóm khách hàng/i });
    await user.selectOptions(groupSelect, "grp-001");

    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    const url = new URL(capturedUrls[capturedUrls.length - 1]);
    expect(url.searchParams.get("groupId")).toBe("grp-001");
  });

  it("'Khách lẻ' tab filters by type=retail (AC-017-2)", async () => {
    const user = userEvent.setup();
    const capturedUrls: string[] = [];

    server.use(
      http.get("*/api/v1/customers", ({ request }) => {
        capturedUrls.push(request.url);
        return HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0 });
      }),
    );

    renderWithProviders(<CustomerListScreen />);
    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    capturedUrls.length = 0;

    await user.click(screen.getByRole("tab", { name: /khách lẻ/i }));

    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    const url = new URL(capturedUrls[capturedUrls.length - 1]);
    expect(url.searchParams.get("type")).toBe("retail");
  });
});

describe("CustomerListScreen — pagination (AC-017-1)", () => {
  it("shows pagination when totalCount > pageSize", async () => {
    server.use(
      http.get("*/api/v1/customers", ({ request }) => {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get("page") ?? "1", 10);
        return HttpResponse.json({
          items: [
            {
              id: `cust-p${page}`,
              code: `KH0000${page}`,
              name: `Customer Page ${page}`,
              phone: null,
              type: "retail",
              level: null,
              groupId: null,
              groupName: null,
              cardCode: null,
              totalAmount: null,
              points: null,
              purchaseCount: null,
              totalQuantity: null,
              purchaseCycleDays: null,
              createdAt: "2026-01-01T00:00:00Z",
            },
          ],
          page,
          pageSize: 20,
          totalCount: 25,
        });
      }),
    );

    renderWithProviders(<CustomerListScreen />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /trang sau/i })).toBeInTheDocument();
    });
  });
});

describe("CustomerListScreen — 'Thêm mới' button (AC-017-6)", () => {
  it("renders 'Thêm mới' button", () => {
    renderWithProviders(<CustomerListScreen />);
    expect(screen.getByRole("button", { name: /thêm mới/i })).toBeInTheDocument();
  });

  it("'Thêm mới' navigates to /customers/new", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CustomerListScreen />);
    await user.click(screen.getByRole("button", { name: /thêm mới/i }));
    expect(mockPush).toHaveBeenCalledWith("/customers/new");
  });
});

describe("CustomerListScreen — open detail panel (AC-017-16)", () => {
  it("clicking customer name opens the detail panel", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CustomerListScreen />);

    await waitFor(() => {
      expect(screen.getByText("Nguyễn Thị Lan")).toBeInTheDocument();
    });

    await user.click(screen.getByText("Nguyễn Thị Lan"));

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: /chi tiết khách hàng/i })).toBeInTheDocument();
    });
  });
});

// ─── CustomerDetailPanel ──────────────────────────────────────────────────────

describe("CustomerDetailPanel — loading state", () => {
  it("shows panel container before data loads", () => {
    renderWithProviders(
      <CustomerDetailPanel
        customerId="cust-001"
        onClose={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    );
    // The panel (the shared modal drawer, role dialog) is immediately visible
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("CustomerDetailPanel — success state (AC-017-16..19)", () => {
  it("shows customer name and code after load (AC-017-16)", async () => {
    server.use(
      http.get("*/api/v1/customers/:id", () =>
        HttpResponse.json(makeCustomerDetail()),
      ),
    );
    renderWithProviders(
      <CustomerDetailPanel
        customerId="cust-001"
        onClose={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("Nguyễn Thị Lan")).toBeInTheDocument();
      expect(screen.getAllByText("KH00001")[0]).toBeInTheDocument();
    });
  });

  it("renders all 5 tabs (AC-017-17)", async () => {
    server.use(
      http.get("*/api/v1/customers/:id", () =>
        HttpResponse.json(makeCustomerDetail()),
      ),
    );
    renderWithProviders(
      <CustomerDetailPanel
        customerId="cust-001"
        onClose={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /thông tin/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /lịch sử mua hàng/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /lịch sử chăm sóc/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /bảo hành/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /lịch sử sửa/i })).toBeInTheDocument();
    });
  });

  it("placeholder tabs show 'Chức năng đang phát triển' (AC-017-18)", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/v1/customers/:id", () =>
        HttpResponse.json(makeCustomerDetail()),
      ),
    );
    renderWithProviders(
      <CustomerDetailPanel
        customerId="cust-001"
        onClose={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /lịch sử mua hàng/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("tab", { name: /lịch sử mua hàng/i }));

    await waitFor(() => {
      expect(screen.getByText(/Chức năng đang phát triển/i)).toBeInTheDocument();
    });
  });

  it("stats fields show '—' for null values (AC-017-20)", async () => {
    server.use(
      http.get("*/api/v1/customers/:id", () =>
        HttpResponse.json(makeCustomerDetail({ stats: { ...NULL_STATS } })),
      ),
    );
    renderWithProviders(
      <CustomerDetailPanel
        customerId="cust-001"
        onClose={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    );
    await waitFor(() => {
      // Stats section shows "—" for all null fields
      const dashes = screen.getAllByText("—");
      expect(dashes.length).toBeGreaterThanOrEqual(7);
    });
  });

  it("close button calls onClose (AC-017-19)", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    server.use(
      http.get("*/api/v1/customers/:id", () =>
        HttpResponse.json(makeCustomerDetail()),
      ),
    );
    renderWithProviders(
      <CustomerDetailPanel
        customerId="cust-001"
        onClose={onClose}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /đóng/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: /đóng/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("CustomerDetailPanel — delete (AC-017-21..22)", () => {
  it("shows delete confirmation when Xóa is clicked (AC-017-21)", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/v1/customers/:id", () =>
        HttpResponse.json(makeCustomerDetail()),
      ),
    );
    renderWithProviders(
      <CustomerDetailPanel
        customerId="cust-001"
        onClose={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /thao tác/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /thao tác/i }));
    await waitFor(() => {
      expect(screen.getByRole("menuitem", { name: /xóa/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole("menuitem", { name: /xóa/i }));

    await waitFor(() => {
      expect(screen.getByRole("alertdialog", { name: /xác nhận xóa/i })).toBeInTheDocument();
    });
  });

  it("successful delete calls onDeleted (AC-017-22)", async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    server.use(
      http.get("*/api/v1/customers/:id", () =>
        HttpResponse.json(makeCustomerDetail()),
      ),
      http.delete("*/api/v1/customers/:id", () =>
        new HttpResponse(null, { status: 204 }),
      ),
    );
    renderWithProviders(
      <CustomerDetailPanel
        customerId="cust-001"
        onClose={vi.fn()}
        onDeleted={onDeleted}
        onEdit={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /thao tác/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /thao tác/i }));
    await waitFor(() => {
      expect(screen.getByRole("menuitem", { name: /xóa/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole("menuitem", { name: /xóa/i }));
    await waitFor(() => {
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });

    const confirmBtn = within(screen.getByRole("alertdialog")).getByRole("button", { name: /^xóa$/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(onDeleted).toHaveBeenCalledOnce();
    });
  });

  it("delete 409 shows error in panel", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/v1/customers/:id", () =>
        HttpResponse.json(makeCustomerDetail()),
      ),
      http.delete("*/api/v1/customers/:id", () =>
        HttpResponse.json(
          {
            type: "https://tools.ietf.org/html/rfc9110#section-15.5.10",
            title: "Conflict",
            status: 409,
            traceId: "test",
            detail: "Khách hàng có dữ liệu liên quan.",
          },
          { status: 409 },
        ),
      ),
    );
    renderWithProviders(
      <CustomerDetailPanel
        customerId="cust-001"
        onClose={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /thao tác/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /thao tác/i }));
    await user.click(screen.getByRole("menuitem", { name: /xóa/i }));
    await waitFor(() => {
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });

    const confirmBtn = within(screen.getByRole("alertdialog")).getByRole("button", { name: /^xóa$/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(screen.getByText(/Khách hàng có dữ liệu liên quan/i)).toBeInTheDocument();
    });
  });
});

// ─── CustomerForm ─────────────────────────────────────────────────────────────

describe("CustomerForm — validation (AC-017-9..10)", () => {
  it("shows error when name is empty (AC-017-9)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CustomerForm />);

    await user.click(screen.getByRole("button", { name: /lưu/i }));

    await waitFor(() => {
      expect(screen.getByText(/họ và tên là bắt buộc/i)).toBeInTheDocument();
    });
  });

  it("shows error for invalid phone format (AC-017-10)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CustomerForm />);

    const nameInput = screen.getByRole("textbox", { name: /họ và tên/i });
    await user.type(nameInput, "Test Customer");

    const phoneInput = screen.getByRole("textbox", { name: /số điện thoại/i });
    await user.type(phoneInput, "1234"); // Invalid

    await user.click(screen.getByRole("button", { name: /lưu/i }));

    await waitFor(() => {
      expect(screen.getByText(/số điện thoại phải là 10 chữ số bắt đầu bằng 0/i)).toBeInTheDocument();
    });
  });
});

describe("CustomerForm — submit success (AC-017-8)", () => {
  it("calls EP-020 POST /api/v1/customers with the form data", async () => {
    const user = userEvent.setup();
    const capturedBodies: unknown[] = [];

    server.use(
      http.post("*/api/v1/customers", async ({ request }) => {
        capturedBodies.push(await request.json());
        return HttpResponse.json(makeCustomerDetail(), { status: 201 });
      }),
    );

    renderWithProviders(<CustomerForm />);

    const nameInput = screen.getByRole("textbox", { name: /họ và tên/i });
    await user.type(nameInput, "New Customer");

    await user.click(screen.getByRole("button", { name: /lưu/i }));

    await waitFor(() => {
      expect(capturedBodies.length).toBe(1);
    });
    expect((capturedBodies[0] as Record<string, unknown>).name).toBe("New Customer");
  });
});

describe("CustomerForm — 409 conflict (AC-017-11)", () => {
  it("shows server 409 error per field", async () => {
    const user = userEvent.setup();

    server.use(
      http.post("*/api/v1/customers", () =>
        HttpResponse.json(
          {
            type: "https://tools.ietf.org/html/rfc9110#section-15.5.10",
            title: "Conflict",
            status: 409,
            traceId: "test",
            errors: { phone: ["Số điện thoại đã được sử dụng."] },
          },
          { status: 409 },
        ),
      ),
    );

    renderWithProviders(<CustomerForm />);

    const nameInput = screen.getByRole("textbox", { name: /họ và tên/i });
    await user.type(nameInput, "Test Customer");

    const phoneInput = screen.getByRole("textbox", { name: /số điện thoại/i });
    await user.type(phoneInput, "0912345678");

    await user.click(screen.getByRole("button", { name: /lưu/i }));

    await waitFor(() => {
      expect(screen.getByText(/Số điện thoại đã được sử dụng/i)).toBeInTheDocument();
    });
  });
});

describe("CustomerForm — edit mode (AC-017-11..15)", () => {
  it("prefills form with initial data in edit mode", () => {
    renderWithProviders(
      <CustomerForm initialData={makeCustomerDetail()} customerId="cust-001" />,
    );
    const nameInput = screen.getByRole("textbox", { name: /họ và tên/i }) as HTMLInputElement;
    expect(nameInput.value).toBe("Nguyễn Thị Lan");
  });

  it("code field is read-only in edit mode (AC-017-14)", () => {
    renderWithProviders(
      <CustomerForm initialData={makeCustomerDetail()} customerId="cust-001" />,
    );
    const codeInput = screen.getByRole("textbox", { name: /mã khách hàng/i });
    expect(codeInput).toHaveAttribute("readonly");
  });

  it("calls EP-022 PUT on submit in edit mode (AC-017-11)", async () => {
    const user = userEvent.setup();
    const capturedPuts: unknown[] = [];

    server.use(
      http.put("*/api/v1/customers/:id", async ({ request }) => {
        capturedPuts.push(await request.json());
        return HttpResponse.json(makeCustomerDetail());
      }),
    );

    renderWithProviders(
      <CustomerForm initialData={makeCustomerDetail()} customerId="cust-001" />,
    );

    await user.click(screen.getByRole("button", { name: /lưu/i }));

    await waitFor(() => {
      expect(capturedPuts.length).toBe(1);
    });
  });
});
