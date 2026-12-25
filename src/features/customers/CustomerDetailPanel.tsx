"use client";

/**
 * CustomerDetailPanel — SCR-019.
 * Panel from the right edge showing customer detail, on the shared modal surface (ADR-027 D-4):
 * the page behind is inert, focus stays inside, Escape closes, focus returns to the opener.
 * EP-021 (load), EP-024 (delete).
 * AC-017-16..22.
 *
 * Restyle (T-265, REQ-007 v3): tokens and shared components only. The tabs, the "Thông tin"
 * groups and rows, the delete confirmation, the 409 message and every word are the ones the code
 * already had. The shared surface always titles its dialog, so the title "Chi tiết khách hàng"
 * (the panel's existing accessible name) is read by screen readers and not shown; the header
 * keeps the customer name and code (AC-007-24).
 */
import React, { useEffect, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModalSurface } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Menu, MenuItem } from "@/components/ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useApiClient } from "@/lib/api/use-api-client";
import { getCustomer, deleteCustomer } from "./customers-api";
import type { CustomerDetail } from "./types";
import type { ApiError } from "@/lib/api/client";

export interface CustomerDetailPanelProps {
  customerId: string;
  onClose: () => void;
  onDeleted: () => void;
  onEdit: (id: string) => void;
}

const DETAIL_TABS = [
  { key: "info", label: "Thông tin" },
  { key: "orders", label: "Lịch sử mua hàng" },
  { key: "care", label: "Lịch sử chăm sóc" },
  { key: "warranty", label: "Bảo hành" },
  { key: "history", label: "Lịch sử sửa" },
];

const TYPE_LABELS: Record<string, string> = {
  retail: "Khách lẻ",
  wholesale: "Khách buôn",
};

const GENDER_LABELS: Record<string, string> = {
  male: "Nam",
  female: "Nữ",
  other: "Khác",
};

/**
 * The look of the shared Drawer at the panel's old width (32 rem). The shared Drawer cannot hide
 * its required title (it takes no class), so the surface is used directly, as the product detail
 * modal and the product filter drawer do: the title h3 is visually hidden.
 */
const PANEL_CLASS =
  "inset-y-0 right-0 flex h-full w-full max-w-lg flex-col overflow-y-auto rounded-l-panel border-l border-line bg-surface-card p-5 shadow-modal *:data-[slot=dialog-title]:sr-only " +
  "data-[state=open]:animate-drawer-in data-[state=closed]:animate-drawer-out";

// Tabs: accent underline on the active one, muted text on the others (same as the list tabs).
const TAB_BASE =
  "-mb-px whitespace-nowrap rounded-t-control border-b-2 px-3 py-2 text-base transition-colors duration-(--dur-hover) ease-ui " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
const TAB_ACTIVE = "border-accent font-medium text-text";
const TAB_IDLE = "border-transparent text-text-2 hover:text-text";

function formatDate(isoDate: string | null): string {
  if (!isoDate) return "—";
  try {
    // Handle both YYYY-MM-DD and ISO datetime
    const d = new Date(isoDate);
    return d.toLocaleDateString("vi-VN");
  } catch {
    return isoDate;
  }
}

/** Label (fixed 10 rem, muted) and value (wraps inside the row, so a long value never widens the panel). */
function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-1 text-sm">
      <span className="w-40 shrink-0 text-text-2">{label}</span>
      <span className="min-w-0 wrap-anywhere text-text">{value ?? "—"}</span>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 text-base font-medium text-text">{children}</h3>;
}

export function CustomerDetailPanel({
  customerId,
  onClose,
  onDeleted,
  onEdit,
}: CustomerDetailPanelProps) {
  const client = useApiClient();
  const [activeTab, setActiveTab] = useState("info");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { status, data, error } = useApiResource<CustomerDetail>(
    (c) => getCustomer(c, customerId),
    `customer-detail-${customerId}`,
  );

  // A click on the backdrop closes the panel (VC-19). The shared surface never closes on an outside
  // click, so the overlay is watched here.
  useEffect(() => {
    function onDocumentClick(e: MouseEvent) {
      if (e.target instanceof Element && e.target.closest('[data-slot="dialog-overlay"]')) onClose();
    }
    document.addEventListener("click", onDocumentClick);
    return () => document.removeEventListener("click", onDocumentClick);
  }, [onClose]);

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCustomer(client, customerId);
      onDeleted();
    } catch (err) {
      const ae = err as ApiError;
      if (ae.status === 409) {
        setDeleteError(
          ae.problem?.detail ??
            ae.problem?.title ??
            "Không thể xóa khách hàng do có dữ liệu liên quan.",
        );
      } else {
        setDeleteError(ae.problem?.title ?? "Không thể xóa khách hàng.");
      }
      setDeleting(false);
      // Keep dialog open on error so the message is visible
    }
  }

  return (
    <ModalSurface title="Chi tiết khách hàng" onClose={onClose} contentClassName={PANEL_CLASS}>
      <div className="flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {status === "success" && data ? (
              <>
                <h2 className="wrap-anywhere text-lg font-medium text-text">{data.name}</h2>
                <p className="font-mono text-xs tabular-nums text-text-2">{data.code}</p>
              </>
            ) : status === "loading" ? (
              <Skeleton className="h-5 w-32" />
            ) : (
              <h2 className="text-lg font-medium text-text">Chi tiết khách hàng</h2>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {/* Thao tác menu (shared Menu: arrow keys, Escape, placed inside the viewport) */}
            <Menu
              panelClassName="w-36"
              trigger={(props) => (
                <Button
                  variant="secondary"
                  size="sm"
                  {...props}
                  rightIcon={<ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-4" />}
                >
                  Thao tác
                </Button>
              )}
            >
              <MenuItem onClick={() => onEdit(customerId)}>Sửa</MenuItem>
              <MenuItem className="text-danger" onClick={() => setShowDeleteConfirm(true)}>
                Xóa
              </MenuItem>
            </Menu>
            {/* Close button */}
            <IconButton
              aria-label="Đóng"
              onClick={onClose}
              icon={<X aria-hidden="true" strokeWidth={1.5} className="size-4" />}
            />
          </div>
        </div>

        {/* Delete confirm */}
        {showDeleteConfirm && (
          <div
            role="alertdialog"
            aria-label="Xác nhận xóa"
            className="rounded-card border border-danger/25 bg-danger-tint p-3 text-sm"
          >
            <p className="font-medium text-danger">
              Bạn có chắc muốn xóa khách hàng này?
            </p>
            {deleteError && (
              <p className="mt-1 text-danger">{deleteError}</p>
            )}
            <div className="mt-3 flex gap-2">
              <Button
                variant="destructive"
                size="sm"
                loading={deleting}
                onClick={() => void handleDelete()}
              >
                Xóa
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={deleting}
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeleteError(null);
                }}
              >
                Huỷ
              </Button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div
          className="flex flex-wrap border-b border-line"
          role="tablist"
          aria-label="Chi tiết khách hàng"
        >
          {DETAIL_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(TAB_BASE, activeTab === tab.key ? TAB_ACTIVE : TAB_IDLE)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div role="tabpanel">
          {activeTab !== "info" ? (
            <div className="flex items-center justify-center py-12 text-center text-sm text-text-2">
              Chức năng đang phát triển
            </div>
          ) : status === "loading" ? (
            <LoadingSkeleton />
          ) : status === "error" ? (
            <Alert variant="error">
              <p>Không tải được thông tin khách hàng.</p>
              {error?.problem?.traceId && (
                <p className="mt-1 font-mono text-xs text-text-2">
                  Trace: {error.problem.traceId}
                </p>
              )}
            </Alert>
          ) : data ? (
            <InfoTab data={data} />
          ) : null}
        </div>
      </div>
    </ModalSurface>
  );
}

function LoadingSkeleton() {
  return (
    <div role="status" className="space-y-3" aria-busy="true" aria-label="Đang tải...">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="h-4 w-32 shrink-0" />
          <Skeleton className="h-4 flex-1" />
        </div>
      ))}
    </div>
  );
}

function InfoTab({ data }: { data: CustomerDetail }) {
  const stats = data.stats;

  return (
    <div className="divide-y divide-line">
      {/* Basic info */}
      <section aria-label="Thông tin chính" className="py-4 first:pt-0">
        <SectionTitle>Thông tin chính</SectionTitle>
        <InfoRow label="Mã khách hàng" value={data.code} />
        <InfoRow label="Loại khách" value={TYPE_LABELS[data.type] ?? data.type} />
        <InfoRow label="Nhóm" value={data.groupName} />
        <InfoRow label="Cấp độ" value={data.level} />
        <InfoRow
          label="Trạng thái"
          value={
            <Badge variant="success" size="sm">
              Hoạt động
            </Badge>
          }
        />
        <InfoRow label="Ngày tạo" value={formatDate(data.createdAt)} />
        <InfoRow label="Cập nhật" value={formatDate(data.updatedAt)} />
      </section>

      {/* Contact */}
      <section aria-label="Liên hệ" className="py-4">
        <SectionTitle>Liên hệ</SectionTitle>
        <InfoRow label="Số điện thoại" value={data.phone} />
        <InfoRow label="Email" value={data.email} />
        <InfoRow
          label="Facebook"
          value={
            data.facebook
              ? data.facebook.startsWith("https://")
                ? (
                    <a
                      href={data.facebook}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="rounded-sm text-accent-ink underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {data.facebook}
                    </a>
                  )
                : data.facebook
              : null
          }
        />
        <InfoRow label="Ngày sinh" value={data.dateOfBirth ? formatDate(data.dateOfBirth) : null} />
        <InfoRow label="Giới tính" value={data.gender ? GENDER_LABELS[data.gender] ?? data.gender : null} />
        <InfoRow label="Căn cước" value={data.idCard} />
        <InfoRow label="Mã thẻ" value={data.cardCode} />
      </section>

      {/* Address */}
      <section aria-label="Địa chỉ" className="py-4">
        <SectionTitle>Địa chỉ</SectionTitle>
        {(data.province3 ?? data.district3 ?? data.ward3) && (
          <InfoRow
            label="Địa chỉ 3 cấp"
            value={[data.ward3, data.district3, data.province3]
              .filter(Boolean)
              .join(", ")}
          />
        )}
        {(data.province2 ?? data.ward2) && (
          <InfoRow
            label="Địa chỉ 2 cấp"
            value={[data.ward2, data.province2].filter(Boolean).join(", ")}
          />
        )}
        <InfoRow label="Địa chỉ" value={data.address} />
      </section>

      {/* Referral / salesperson */}
      <section aria-label="Giới thiệu và bán hàng" className="py-4">
        <SectionTitle>Giới thiệu và bán hàng</SectionTitle>
        <InfoRow
          label="Khách giới thiệu"
          value={
            data.referrerName
              ? `${data.referrerCode ?? ""} — ${data.referrerName}`.trim()
              : null
          }
        />
        <InfoRow label="Nhân viên bán hàng" value={data.salespersonName} />
      </section>

      {/* Company */}
      {(data.companyName ?? data.taxCode ?? data.companyAddress) && (
        <section aria-label="Công ty" className="py-4">
          <SectionTitle>Công ty</SectionTitle>
          <InfoRow label="Tên công ty" value={data.companyName} />
          <InfoRow label="Mã số thuế" value={data.taxCode} />
          <InfoRow label="Địa chỉ công ty" value={data.companyAddress} />
        </section>
      )}

      {/* Note */}
      {data.note && (
        <section aria-label="Ghi chú" className="py-4">
          <SectionTitle>Ghi chú</SectionTitle>
          <p className="wrap-anywhere whitespace-pre-wrap text-sm text-text">{data.note}</p>
        </section>
      )}

      {/* Tags */}
      {data.tags.length > 0 && (
        <section aria-label="Nhãn" className="py-4">
          <SectionTitle>Nhãn</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {data.tags.map((tag) => (
              <Badge key={tag} variant="info" size="sm" className="max-w-full wrap-anywhere">
                {tag}
              </Badge>
            ))}
          </div>
        </section>
      )}

      {/* Stats — always null in MVP (ADR-021) */}
      <section aria-label="Lịch sử giao dịch" className="py-4 last:pb-0">
        <SectionTitle>Lịch sử giao dịch</SectionTitle>
        <InfoRow
          label="Tổng số hoá đơn"
          value={stats.invoiceCount != null ? String(stats.invoiceCount) : "—"}
        />
        <InfoRow
          label="Điểm tích luỹ"
          value={stats.points != null ? String(stats.points) : "—"}
        />
        <InfoRow
          label="Tổng số ngày mua"
          value={stats.purchaseDays != null ? String(stats.purchaseDays) : "—"}
        />
        <InfoRow
          label="Tổng tiền tích luỹ"
          value={stats.totalAmount != null ? String(stats.totalAmount) : "—"}
        />
        <InfoRow
          label="Tổng sản phẩm đã mua"
          value={stats.totalProducts != null ? String(stats.totalProducts) : "—"}
        />
        <InfoRow
          label="Ngày bắt đầu mua hàng"
          value={stats.firstPurchaseDate ? formatDate(stats.firstPurchaseDate) : "—"}
        />
        <InfoRow
          label="Ngày mua cuối cùng"
          value={stats.lastPurchaseDate ? formatDate(stats.lastPurchaseDate) : "—"}
        />
      </section>
    </div>
  );
}
