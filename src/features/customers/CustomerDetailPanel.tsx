"use client";

/**
 * CustomerDetailPanel — SCR-019.
 * Slide-in right panel showing customer detail.
 * EP-021 (load), EP-024 (delete).
 * AC-017-16..22.
 */
import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-2 text-sm py-1">
      <span className="w-40 shrink-0 text-gray-500">{label}</span>
      <span className="text-gray-900 break-all">{value ?? "—"}</span>
    </div>
  );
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
  const [showActionsMenu, setShowActionsMenu] = useState(false);

  const { status, data, error } = useApiResource<CustomerDetail>(
    (c) => getCustomer(c, customerId),
    `customer-detail-${customerId}`,
  );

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
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/40 z-40"
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Panel */}
      <aside
        className="fixed right-0 top-0 h-full w-full max-w-lg bg-white z-50 overflow-y-auto flex flex-col shadow-xl"
        aria-label="Chi tiết khách hàng"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-gray-200">
          <div className="min-w-0">
            {status === "success" && data ? (
              <>
                <h2 className="font-semibold text-gray-900 truncate">{data.name}</h2>
                <p className="text-xs text-gray-500">{data.code}</p>
              </>
            ) : status === "loading" ? (
              <div className="h-5 w-32 rounded bg-gray-200 animate-pulse" />
            ) : (
              <h2 className="font-semibold text-gray-900">Chi tiết khách hàng</h2>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {/* Thao tác menu */}
            <div className="relative">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowActionsMenu((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={showActionsMenu}
              >
                Thao tác ▾
              </Button>
              {showActionsMenu && (
                <div
                  className="absolute right-0 top-full mt-1 w-36 rounded border border-gray-200 bg-white shadow-md z-10"
                  role="menu"
                >
                  <button
                    role="menuitem"
                    className="block w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"
                    onClick={() => {
                      setShowActionsMenu(false);
                      onEdit(customerId);
                    }}
                  >
                    Sửa
                  </button>
                  <button
                    role="menuitem"
                    className="block w-full px-4 py-2 text-left text-sm text-danger-600 hover:bg-danger-50"
                    onClick={() => {
                      setShowActionsMenu(false);
                      setShowDeleteConfirm(true);
                    }}
                  >
                    Xóa
                  </button>
                </div>
              )}
            </div>
            {/* Close button */}
            <button
              type="button"
              aria-label="Đóng"
              onClick={onClose}
              className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Delete confirm */}
        {showDeleteConfirm && (
          <div
            role="alertdialog"
            aria-label="Xác nhận xóa"
            className="mx-4 mt-3 rounded border border-danger-200 bg-danger-50 p-3 text-sm"
          >
            <p className="font-medium text-danger-800">
              Bạn có chắc muốn xóa khách hàng này?
            </p>
            {deleteError && (
              <p className="mt-1 text-danger-700">{deleteError}</p>
            )}
            <div className="mt-2 flex gap-2">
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
          className="flex border-b border-gray-200 px-4"
          role="tablist"
          aria-label="Chi tiết khách hàng"
        >
          {DETAIL_TABS.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={[
                "px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                activeTab === tab.key
                  ? "border-primary-600 text-primary-600"
                  : "border-transparent text-gray-600 hover:text-gray-900",
              ].join(" ")}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 p-4" role="tabpanel">
          {activeTab !== "info" ? (
            <div className="flex items-center justify-center py-12 text-sm text-gray-400">
              Chức năng đang phát triển
            </div>
          ) : status === "loading" ? (
            <LoadingSkeleton />
          ) : status === "error" ? (
            <div className="text-sm text-danger-600">
              <p>Không tải được thông tin khách hàng.</p>
              {error?.problem?.traceId && (
                <p className="text-xs text-gray-400 mt-1">
                  Trace: {error.problem.traceId}
                </p>
              )}
            </div>
          ) : data ? (
            <InfoTab data={data} />
          ) : null}
        </div>
      </aside>
    </>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Đang tải...">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex gap-2">
          <div className="h-4 w-32 rounded bg-gray-200 animate-pulse" />
          <div className="h-4 flex-1 rounded bg-gray-200 animate-pulse" />
        </div>
      ))}
    </div>
  );
}

function InfoTab({ data }: { data: CustomerDetail }) {
  const stats = data.stats;

  return (
    <div className="space-y-6">
      {/* Basic info */}
      <section aria-label="Thông tin chính">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
          Thông tin chính
        </h3>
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
      <section aria-label="Liên hệ">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
          Liên hệ
        </h3>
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
                      className="text-primary-600 underline"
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
      <section aria-label="Địa chỉ">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
          Địa chỉ
        </h3>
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
      <section aria-label="Giới thiệu và bán hàng">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
          Giới thiệu và bán hàng
        </h3>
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
        <section aria-label="Công ty">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Công ty
          </h3>
          <InfoRow label="Tên công ty" value={data.companyName} />
          <InfoRow label="Mã số thuế" value={data.taxCode} />
          <InfoRow label="Địa chỉ công ty" value={data.companyAddress} />
        </section>
      )}

      {/* Note */}
      {data.note && (
        <section aria-label="Ghi chú">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Ghi chú
          </h3>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">{data.note}</p>
        </section>
      )}

      {/* Tags */}
      {data.tags.length > 0 && (
        <section aria-label="Nhãn">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Nhãn
          </h3>
          <div className="flex flex-wrap gap-1">
            {data.tags.map((tag) => (
              <Badge key={tag} variant="info" size="sm">
                {tag}
              </Badge>
            ))}
          </div>
        </section>
      )}

      {/* Stats — always null in MVP (ADR-021) */}
      <section aria-label="Lịch sử giao dịch">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
          Lịch sử giao dịch
        </h3>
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
