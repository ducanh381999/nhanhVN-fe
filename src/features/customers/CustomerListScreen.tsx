"use client";

/**
 * CustomerListScreen — SCR-017.
 * EP-019 (list), EP-023 (groups), EP-024 (delete via panel).
 * AC-017-1..7, AC-017-20..22.
 *
 * Restyle (T-265, REQ-007 v3): tokens and the shared Table, Alert, EmptyState, Select, Input and
 * Button only. The tabs, the filter bar, the nine columns, the 20 rows per page, the pager and
 * every word are the ones the code already had (design-direction section 8.1 lists no text change
 * for this screen).
 */
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, SearchX } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { SkeletonTableRows } from "@/components/ui/skeleton";
import { Table, TBody, THead, Td, Th, Tr } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { useApiResource } from "@/lib/api/use-api-resource";
import { listCustomers, listCustomerGroups } from "./customers-api";
import { CustomerDetailPanel } from "./CustomerDetailPanel";
import type {
  CustomerListItem,
  CustomerListPage,
  CustomerGroupsResponse,
  CustomerGroup,
} from "./types";
import type { ApiError } from "@/lib/api/client";

const PAGE_SIZE = 20;

const CUSTOMER_TYPE_OPTIONS = [
  { value: "", label: "Tất cả loại" },
  { value: "retail", label: "Khách lẻ" },
  { value: "wholesale", label: "Khách buôn" },
];

const TYPE_LABELS: Record<string, string> = {
  retail: "Khách lẻ",
  wholesale: "Khách buôn",
};

const SEGMENT_TABS = [
  { key: "all", label: "Tất cả", type: "" },
  { key: "retail", label: "Khách lẻ", type: "retail" },
  { key: "wholesale", label: "Khách buôn", type: "wholesale" },
  { key: "vip", label: "Khách VIP", type: "", disabled: true },
  { key: "other", label: "Khác", type: "", disabled: true },
];

// Tabs: accent underline on the active one, muted text on the others. The underline overlaps the
// strip's own border (-mb-px) and the ring is inset so neither is clipped. Same as the product tabs.
const TAB_BASE =
  "-mb-px whitespace-nowrap rounded-t-control border-b-2 px-4 py-2 text-base transition-colors duration-(--dur-hover) ease-ui " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
const TAB_ACTIVE = "border-accent font-medium text-text";
const TAB_IDLE = "border-transparent text-text-2 hover:text-text";
const TAB_DISABLED = "cursor-not-allowed border-transparent text-text-3";

/** The nine columns of the table (and of its loading rows). */
const COLUMNS = 9;

export function CustomerListScreen() {
  const router = useRouter();

  // Filter state
  const [inputQ, setInputQ] = useState("");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [groupId, setGroupId] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [page, setPage] = useState(1);

  // Detail panel
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Refresh key — incremented after a successful delete
  const [refreshKey, setRefreshKey] = useState(0);

  // Effective type comes from the active tab (if the tab sets a type) or the dropdown
  const tabType = SEGMENT_TABS.find((t) => t.key === activeTab)?.type ?? "";
  const effectiveType = tabType !== "" ? tabType : type;

  const listKey = JSON.stringify({
    q,
    effectiveType,
    groupId,
    page,
    pageSize: PAGE_SIZE,
    refreshKey,
  });

  const {
    status,
    data,
    error,
    retry,
  } = useApiResource<CustomerListPage>(
    (c) =>
      listCustomers(c, {
        q: q || undefined,
        type: effectiveType || undefined,
        groupId: groupId || undefined,
        page: String(page),
        pageSize: String(PAGE_SIZE),
      }),
    listKey,
  );

  const { data: groupsData } = useApiResource<CustomerGroupsResponse>(
    (c) => listCustomerGroups(c),
    "customer-groups",
  );
  const groups: CustomerGroup[] = groupsData?.items ?? [];

  function handleFilter() {
    setQ(inputQ.trim());
    setPage(1);
  }

  function handleTabChange(key: string) {
    if (SEGMENT_TABS.find((t) => t.key === key)?.disabled) return;
    setActiveTab(key);
    setType("");
    setPage(1);
  }

  function handleTypeChange(v: string) {
    setType(v as string);
    setActiveTab("all");
    setPage(1);
  }

  function handleGroupChange(v: string) {
    setGroupId(v as string);
    setPage(1);
  }

  const items = data?.items ?? [];
  const totalCount =
    data?.totalCount != null
      ? typeof data.totalCount === "string"
        ? parseInt(data.totalCount, 10)
        : data.totalCount
      : 0;

  const groupOptions = [
    { value: "", label: "Tất cả nhóm" },
    ...groups.map((g) => ({ value: g.id, label: g.name })),
  ];

  return (
    <PageContainer
      title="Khách hàng"
      actions={
        <Button
          variant="primary"
          leftIcon={<Plus aria-hidden="true" strokeWidth={1.5} className="size-4" />}
          onClick={() => router.push("/customers/new")}
        >
          Thêm mới
        </Button>
      }
    >
      {/* Segment tabs */}
      <div
        className="flex flex-wrap border-b border-line"
        role="tablist"
        aria-label="Phân đoạn khách hàng"
      >
        {SEGMENT_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            disabled={tab.disabled}
            onClick={() => handleTabChange(tab.key)}
            className={cn(
              TAB_BASE,
              tab.disabled ? TAB_DISABLED : activeTab === tab.key ? TAB_ACTIVE : TAB_IDLE,
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter bar. The labels are hidden as before; each one now names its control by `for`. */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-48 max-w-sm flex-1">
          <label htmlFor="customer-search" className="sr-only">
            Tìm theo tên, mã khách hàng
          </label>
          <Input
            id="customer-search"
            type="search"
            placeholder="Tìm tên, mã KH..."
            value={inputQ}
            onChange={(e) => setInputQ(e.target.value)}
            maxLength={100}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleFilter();
            }}
          />
        </div>

        {/* Type filter — hidden when a type-specific tab is active */}
        {tabType === "" && (
          <div className="relative min-w-40 max-w-full">
            <label htmlFor="customer-type" className="sr-only">
              Loại khách
            </label>
            <Select
              id="customer-type"
              options={CUSTOMER_TYPE_OPTIONS}
              value={type}
              onChange={(v) => handleTypeChange(v as string)}
            />
          </div>
        )}

        <div className="relative min-w-40 max-w-full">
          <label htmlFor="customer-group" className="sr-only">
            Nhóm khách hàng
          </label>
          <Select
            id="customer-group"
            options={groupOptions}
            value={groupId}
            onChange={(v) => handleGroupChange(v as string)}
          />
        </div>

        <Button variant="secondary" onClick={handleFilter}>
          Lọc
        </Button>
      </div>

      {/* Customer table */}
      <CustomerTable
        status={status}
        items={items}
        error={error}
        onRetry={retry}
        onSelectCustomer={setSelectedId}
      />

      {status === "success" && totalCount > 0 && (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={totalCount}
          onPageChange={setPage}
        />
      )}

      {/* Detail panel (shared modal drawer) */}
      {selectedId && (
        <CustomerDetailPanel
          customerId={selectedId}
          onClose={() => setSelectedId(null)}
          onDeleted={() => {
            setSelectedId(null);
            setRefreshKey((k) => k + 1);
          }}
          onEdit={(id) => router.push(`/customers/${id}/edit`)}
        />
      )}
    </PageContainer>
  );
}

// ─── Customer Table ──────────────────────────────────────────────────────────

interface CustomerTableProps {
  status: "loading" | "success" | "error";
  items: CustomerListItem[];
  error: ApiError | null;
  onRetry: () => void;
  onSelectCustomer: (id: string) => void;
}

/**
 * The shared Table gives the scroll container a name, a tab stop and a ring, so a keyboard user
 * can scroll a wide table (axe scrollable-region-focusable). The region label is the caption's
 * wording; the caption stays as the table's own name.
 */
function CustomerTable({
  status,
  items,
  error,
  onRetry,
  onSelectCustomer,
}: CustomerTableProps) {
  if (status === "loading") {
    return (
      <Table label="Danh sách khách hàng (đang tải)" aria-busy="true">
        <caption className="sr-only">Danh sách khách hàng (đang tải)</caption>
        <THead>
          <CustomerTableHead />
        </THead>
        <TBody>
          <SkeletonTableRows rows={5} columns={COLUMNS} />
        </TBody>
      </Table>
    );
  }

  if (status === "error") {
    return (
      <Alert
        variant="error"
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Thử lại
          </Button>
        }
      >
        <p>Không tải được danh sách khách hàng.</p>
        {error?.problem?.traceId && (
          <p className="mt-1 font-mono text-xs text-text-2">
            Trace: {error.problem.traceId}
          </p>
        )}
      </Alert>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-card border border-line bg-surface-card">
        <EmptyState
          icon={<SearchX strokeWidth={1.5} className="size-5" />}
          title="Không tìm thấy khách hàng"
        />
      </div>
    );
  }

  return (
    <Table label="Danh sách khách hàng">
      <caption className="sr-only">Danh sách khách hàng</caption>
      <THead>
        <CustomerTableHead />
      </THead>
      <TBody>
        {items.map((item) => (
          <CustomerRow
            key={item.id}
            item={item}
            onSelectCustomer={onSelectCustomer}
          />
        ))}
      </TBody>
    </Table>
  );
}

function CustomerTableHead() {
  return (
    <tr className="h-row border-b border-line">
      <Th className="whitespace-nowrap">Mã KH</Th>
      <Th className="whitespace-nowrap">Khách hàng</Th>
      <Th className="whitespace-nowrap">Loại</Th>
      <Th className="whitespace-nowrap">Số điện thoại</Th>
      <Th className="whitespace-nowrap">Cấp độ</Th>
      <Th className="whitespace-nowrap">Nhóm</Th>
      <Th numeric className="whitespace-nowrap">
        Tổng tiền
      </Th>
      <Th numeric className="whitespace-nowrap">
        Điểm
      </Th>
      <Th numeric className="whitespace-nowrap">
        Lần mua
      </Th>
    </tr>
  );
}

function CustomerRow({
  item,
  onSelectCustomer,
}: {
  item: CustomerListItem;
  onSelectCustomer: (id: string) => void;
}) {
  return (
    <Tr>
      {/* Mã KH */}
      <Td code className="whitespace-nowrap text-text-2">
        {item.code}
      </Td>
      {/* Khách hàng (name link → detail panel) */}
      <Td className="min-w-48">
        <button
          type="button"
          className="wrap-anywhere rounded-sm text-left font-medium text-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={(e) => {
            // The panel returns focus here on close; not every browser focuses a clicked button.
            e.currentTarget.focus();
            onSelectCustomer(item.id);
          }}
        >
          {item.name}
        </button>
      </Td>
      {/* Loại */}
      <Td className="whitespace-nowrap text-text-2">
        {TYPE_LABELS[item.type] ?? item.type}
      </Td>
      {/* SĐT */}
      <Td className="whitespace-nowrap tabular-nums text-text-2">
        {item.phone ?? "—"}
      </Td>
      {/* Cấp độ */}
      <Td className="text-text-2">{item.level ?? "—"}</Td>
      {/* Nhóm */}
      <Td className="text-text-2">{item.groupName ?? "—"}</Td>
      {/* Tổng tiền — order domain, null in MVP (ADR-021) */}
      <Td numeric className="text-text-2">
        {item.totalAmount != null ? String(item.totalAmount) : "—"}
      </Td>
      {/* Điểm */}
      <Td numeric className="text-text-2">
        {item.points != null ? String(item.points) : "—"}
      </Td>
      {/* Lần mua */}
      <Td numeric className="text-text-2">
        {item.purchaseCount != null ? String(item.purchaseCount) : "—"}
      </Td>
    </Tr>
  );
}
