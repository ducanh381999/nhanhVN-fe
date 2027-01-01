/**
 * Shared set-up of the tests of the advanced filter drawer SCR-035 (REQ-023 phase O1, T-367): the screen
 * with a header store probe, the helpers that open the drawer and fill its fields, and the contract's key
 * lists as literals (copied from `docs/api-contracts/orders-api.md` "Field keys", not read back from the
 * module under test). Used by the three `order-filter-drawer*.test.tsx` files only.
 *
 * Queries inside the drawer go by label or by attribute where they can, because a role query walks the
 * 49 fields and is slow in jsdom.
 */
import React from "react";
import { vi, beforeEach, afterEach, expect } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { OrderListScreen } from "@/features/orders/OrderListScreen";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { TAY_SON, stubApi, type ApiStub } from "./order-test-support";

/** The stub of the current test; a new one is made before each test. */
export let api: ApiStub;

/**
 * Registers the hooks of a drawer test file: the date is fixed (12:00 on 30/12/2026 in Vietnam), `fetch` is
 * stubbed and restored, and the timeout is long, because each test renders the page and a drawer of 49
 * fields and loads five lists. Call it once at the top of the file.
 */
export function installDrawerSuite(): void {
  vi.setConfig({ testTimeout: 30_000 });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T05:00:00Z"));
    api = stubApi();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}

/** Orders contract, "Field keys": the 49 keys by drawer column (13, 12, 12, 12). */
export const COLUMN_KEYS: string[][] = [
  ["createdDate", "customer", "trackingCode", "totalQuantity", "lineQuantity", "district", "createdByName", "salespersonName", "packer", "careStaff", "companyName", "taxCode", "technician"],
  ["depot", "customerType", "characteristic", "category", "couponCode", "affiliateCode", "carrierConnection", "carrierAccount", "codAmount", "cancelReason", "paymentMethod", "reconciliation"],
  ["status", "number", "salesChannel", "fanpage", "label", "customerTag", "orderType", "stockIssued", "orderSource", "handoverReportNumber", "note", "careNote"],
  ["product", "carrier", "imei", "city", "apiId", "kind", "confirmedDate", "packedDate", "shippedDate", "completedDate", "handoverStatus", "purchaseOrderNumber"],
];

/** Orders contract, "Field keys": the 24 working keys. */
export const WORKING_KEYS = [
  "createdDate", "customer", "totalQuantity", "lineQuantity", "createdByName", "salespersonName", "companyName", "taxCode",
  "depot", "customerType", "characteristic", "category", "paymentMethod",
  "status", "number", "salesChannel", "customerTag", "stockIssued", "note",
  "product", "confirmedDate", "packedDate", "shippedDate", "completedDate",
];

export const DISABLED_KEYS = COLUMN_KEYS.flat().filter((key) => !WORKING_KEYS.includes(key));

/** Drawer image A: the label of each field, in the order of each column. */
export const COLUMN_LABELS: string[][] = [
  ["Ngày tạo", "Khách hàng", "Mã vận đơn", "Số lượng SP", "Số lượng 1 SP", "Quận/huyện", "Người tạo", "NV bán hàng", "Người đóng gói", "NV CSKH", "Tên công ty", "Mã số thuế công ty", "Nhân viên kỹ thuật"],
  ["Cửa hàng", "Loại khách hàng", "Đặc điểm", "Danh mục", "Mã giảm giá", "Mã affiliate", "Kết nối VC", "Tài khoản VC", "Tổng thu hộ", "Lý do hủy hàng", "Thanh toán", "Đối soát"],
  ["Trạng thái", "ID", "Kênh bán", "Fanpage", "Nhãn", "Nhãn khách hàng", "Kiểu", "Xuất kho", "Nguồn đơn hàng", "ID biên bản", "Ghi chú", "Ghi chú CSKH (Nội bộ)"],
  ["Sản phẩm", "Hãng vận chuyển", "IMEI", "Thành phố", "ID từ API", "Loại", "Ngày xác nhận", "Ngày đóng gói", "Ngày gửi hàng", "Ngày giao hàng", "Trạng thái bàn giao", "ID đơn hàng mua"],
];

/** What the first request, and a request with no filter of the drawer, carry. */
export const BASE = { page: "1", pageSize: "50", sort: "-createdAt", from: "2026-10-31", to: "2026-12-30" };

function StoreProbe() {
  const { depotId, setDepotId } = useDepotFilter();
  return (
    <>
      <span data-testid="header-store">{depotId ?? "all"}</span>
      <button type="button" onClick={() => setDepotId(TAY_SON)}>
        header Tây Sơn
      </button>
    </>
  );
}

export function renderScreen() {
  return renderWithProviders(
    <>
      <StoreProbe />
      <OrderListScreen />
    </>,
  );
}

export const loaded = () => screen.findByText("Sản phẩm 2609");
/**
 * The chevron of "Lọc". Ask for it while the drawer is closed (or just closed): while the drawer is open the
 * page behind it is `aria-hidden` and its elements have no accessible name.
 */
export const chevron = () => screen.getByRole("button", { name: "Bộ lọc nâng cao", hidden: true });
/**
 * The quick bar. While the drawer is open the page is `aria-hidden`, and a hidden element has no accessible
 * name, so it is found by its attributes, and its fields by label (`within(quickBar()).getByLabelText`).
 */
export function quickBar(): HTMLElement {
  const bar = document.querySelector<HTMLElement>('form[role="search"][aria-label="Bộ lọc nhanh"]');
  if (!bar) throw new Error("the quick bar is not on the page");
  return bar;
}
/** The query of the last EP-025 request. */
export const sent = () => Object.fromEntries(api.lastList());
export const expectSent = (extra: Record<string, string>) => waitFor(() => expect(sent()).toEqual({ ...BASE, ...extra }));

export function row(dialog: HTMLElement, key: string): HTMLElement {
  const found = dialog.querySelector<HTMLElement>(`[data-field="${key}"]`);
  if (!found) throw new Error(`the drawer has no row for ${key}`);
  return found;
}
/** The keys of the rows on the tab in view, in document order. */
export const shownKeys = (dialog: HTMLElement) => Array.from(dialog.querySelectorAll("[data-field]")).map((el) => el.getAttribute("data-field"));
/** The first control of a row: the one a list fills. */
const firstControl = (dialog: HTMLElement, key: string) => row(dialog, key).querySelector<HTMLInputElement | HTMLSelectElement>("input, select")!;

const STAR_PREFIX = "Đánh dấu bộ lọc hay dùng: ";
export const star = (dialog: HTMLElement, label: string) => within(dialog).getByLabelText<HTMLButtonElement>(`${STAR_PREFIX}${label}`);
export const allStars = (dialog: HTMLElement) => Array.from(dialog.querySelectorAll<HTMLButtonElement>(`button[aria-label^="${STAR_PREFIX}"]`));
/** The labels of the pressed stars, in document order. */
export const pressedLabels = (dialog: HTMLElement) =>
  allStars(dialog)
    .filter((s) => s.getAttribute("aria-pressed") === "true")
    .map((s) => s.getAttribute("aria-label")!.replace(STAR_PREFIX, ""));

/** A field by its visible label (a text field, a date, a number, or a native select). */
export const field = (dialog: HTMLElement, label: string) => within(dialog).getByLabelText<HTMLInputElement | HTMLSelectElement>(label);
export const fillIn = (dialog: HTMLElement, label: string, value: string) => fireEvent.change(field(dialog, label), { target: { value } });
export const choose = (dialog: HTMLElement, label: string, option: string) => userEvent.selectOptions(field(dialog, label), option);
/** A searchable field (Danh mục, Nhãn khách hàng): the row's key, because its label also names the option list. */
export async function pick(dialog: HTMLElement, key: string, option: string) {
  await userEvent.click(row(dialog, key).querySelector<HTMLInputElement>('input[role="combobox"]')!);
  await userEvent.click(await within(row(dialog, key)).findByRole("option", { name: option, hidden: true }));
}
export const apply = (dialog: HTMLElement) => userEvent.click(within(dialog).getByRole("button", { name: "Lọc", hidden: true }));
export const clearAll = (dialog: HTMLElement) => userEvent.click(within(dialog).getByRole("button", { name: "Xóa bộ lọc", hidden: true }));
export const tab = (dialog: HTMLElement, name: string) => within(dialog).getByRole("tab", { name, hidden: true });
export const showTab = (dialog: HTMLElement, name: string) => userEvent.click(tab(dialog, name));
export const closed = () => waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).toBeNull());

export interface OpenOptions {
  /** Wait for the lists of the selects and the comboboxes (false when a test makes one fail). */
  lists?: boolean;
  /** Wait for the stars to be enabled, that is, for the favorites to be read (false when a test holds or fails them). */
  stars?: boolean;
}

/** Presses the chevron and waits for the drawer, the lists of its fields and, by default, the stars. */
export async function openDrawer({ lists = true, stars = true }: OpenOptions = {}): Promise<HTMLElement> {
  await userEvent.click(chevron());
  const dialog = await screen.findByRole("dialog", { name: "Bộ lọc nâng cao" });
  if (lists) {
    for (const key of ["depot", "status", "salesChannel", "category", "customerTag"]) {
      await waitFor(() => expect(firstControl(dialog, key)).toBeEnabled());
    }
  }
  if (stars) await waitFor(() => expect(star(dialog, "Ghi chú")).toBeEnabled());
  return dialog;
}

/** Renders the page, waits for the list and opens the drawer. */
export async function setup(options?: OpenOptions): Promise<HTMLElement> {
  renderScreen();
  await loaded();
  return openDrawer(options);
}

/** Makes every write to EP-065 and EP-066 wait until the test answers it by key. */
export function heldWrites(): Map<string, (r: Response) => void> {
  const held = new Map<string, (r: Response) => void>();
  api.favoriteWrite = ({ key }) =>
    new Promise<Response>((resolve) => {
      held.set(key, resolve);
    });
  return held;
}
