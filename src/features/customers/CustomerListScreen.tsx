"use client";

/**
 * CustomerListScreen — SCR-017.
 * EP-019 (list), EP-023 (groups), EP-024 (delete via panel).
 * AC-017-1..7, AC-017-20..22.
 */
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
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
          onClick={() => router.push("/customers/new")}
        >
          + Thêm mới
        </Button>
      }
    >
      {/* Segment tabs */}
      <div
        className="flex border-b border-gray-200"
        role="tablist"
        aria-label="Phân đoạn khách hàng"
      >
        {SEGMENT_TABS.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            disabled={tab.disabled}
            onClick={() => handleTabChange(tab.key)}
            className={[
              "px-4 py-2 text-sm font-medium border-b-2 transition-colors",
              activeTab === tab.key
                ? "border-primary-600 text-primary-600"
                : "border-transparent text-gray-600 hover:text-gray-900",
              tab.disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-1 min-w-48 max-w-sm items-end gap-2">
          <div className="flex-1">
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
        </div>

        {/* Type filter — hidden when a type-specific tab is active */}
        {tabType === "" && (
          <div className="min-w-40">
            <Select
              options={CUSTOMER_TYPE_OPTIONS}
              value={type}
              onChange={(v) => handleTypeChange(v as string)}
              aria-label="Loại khách"
            />
          </div>
        )}

        <div className="min-w-40">
          <Select
            options={groupOptions}
            value={groupId}
            onChange={(v) => handleGroupChange(v as string)}
            aria-label="Nhóm khách hàng"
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

      {/* Detail panel overlay */}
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

function CustomerTable({
  status,
  items,
  error,
  onRetry,
  onSelectCustomer,
}: CustomerTableProps) {
  if (status === "loading") {
    return (
      <div className="overflow-x-auto">
        <table aria-busy="true" className="w-full text-sm">
          <caption className="sr-only">Danh sách khách hàng (đang tải)</caption>
          <thead>
            <CustomerTableHead />
          </thead>
          <tbody>
            {Array.from({ length: 5 }, (_, i) => (
              <tr key={i} className="border-b border-gray-100">
                {Array.from({ length: 9 }, (__, j) => (
                  <td key={j} className="px-3 py-2.5">
                    <div className="h-4 rounded bg-gray-200 animate-pulse" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="rounded border border-gray-200 p-6 text-sm text-gray-700">
        <p>Không tải được danh sách khách hàng.</p>
        {error?.problem?.traceId && (
          <p className="mt-1 text-xs text-gray-400">
            Trace: {error.problem.traceId}
          </p>
        )}
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={onRetry}
        >
          Thử lại
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return <EmptyState title="Không tìm thấy khách hàng" />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Danh sách khách hàng</caption>
        <thead>
          <CustomerTableHead />
        </thead>
        <tbody>
          {items.map((item) => (
            <CustomerRow
              key={item.id}
              item={item}
              onSelectCustomer={onSelectCustomer}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CustomerTableHead() {
  return (
    <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
      <th scope="col" className="px-3 py-2 text-left">
        Mã KH
      </th>
      <th scope="col" className="px-3 py-2 text-left">
        Khách hàng
      </th>
      <th scope="col" className="px-3 py-2 text-left">
        Loại
      </th>
      <th scope="col" className="px-3 py-2 text-left">
        Số điện thoại
      </th>
      <th scope="col" className="px-3 py-2 text-left">
        Cấp độ
      </th>
      <th scope="col" className="px-3 py-2 text-left">
        Nhóm
      </th>
      <th scope="col" className="px-3 py-2 text-right">
        Tổng tiền
      </th>
      <th scope="col" className="px-3 py-2 text-right">
        Điểm
      </th>
      <th scope="col" className="px-3 py-2 text-right">
        Lần mua
      </th>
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
    <tr className="border-b border-gray-100 hover:bg-gray-50">
      {/* Mã KH */}
      <td className="px-3 py-2.5 font-mono text-xs text-gray-700">
        {item.code}
      </td>
      {/* Khách hàng (name link → detail panel) */}
      <td className="px-3 py-2.5">
        <button
          type="button"
          className="font-medium text-primary-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded"
          onClick={() => onSelectCustomer(item.id)}
        >
          {item.name}
        </button>
      </td>
      {/* Loại */}
      <td className="px-3 py-2.5 text-gray-600">
        {TYPE_LABELS[item.type] ?? item.type}
      </td>
      {/* SĐT */}
      <td className="px-3 py-2.5 text-gray-600">
        {item.phone ?? "—"}
      </td>
      {/* Cấp độ */}
      <td className="px-3 py-2.5 text-gray-600">
        {item.level ?? "—"}
      </td>
      {/* Nhóm */}
      <td className="px-3 py-2.5 text-gray-600">
        {item.groupName ?? "—"}
      </td>
      {/* Tổng tiền — order domain, null in MVP (ADR-021) */}
      <td className="px-3 py-2.5 text-right tabular-nums text-gray-600">
        {item.totalAmount != null ? String(item.totalAmount) : "—"}
      </td>
      {/* Điểm */}
      <td className="px-3 py-2.5 text-right tabular-nums text-gray-600">
        {item.points != null ? String(item.points) : "—"}
      </td>
      {/* Lần mua */}
      <td className="px-3 py-2.5 text-right tabular-nums text-gray-600">
        {item.purchaseCount != null ? String(item.purchaseCount) : "—"}
      </td>
    </tr>
  );
}
