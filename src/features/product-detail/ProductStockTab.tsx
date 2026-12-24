"use client";

/** Tab "Tồn kho": one row per store, a store without stock shows 0 (AC-020-60). */
import React from "react";
import { PackageX, Warehouse } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Td, Th, Tr } from "@/components/ui/table";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import type { ProductDetail } from "@/features/product-form/types";
import { formatQty } from "@/lib/format/number";

const COLUMNS = [
  ["qtyOnHand", "Tồn"],
  ["qtyDefective", "Lỗi"],
  ["qtyInTransit", "Đang giao hàng"],
  ["qtyReserved", "Tạm giữ"],
  ["qtyAvailable", "Có thể bán"],
] as const;

const CARD = "rounded-card border border-line bg-surface-card";
const TABLE_LABEL = "Tồn kho theo cửa hàng";

export function ProductStockTab({ product }: { product: ProductDetail }) {
  const { depots, status } = useDepotFilter();

  if (product.productType === "service") {
    return (
      <div className={CARD}>
        <EmptyState icon={<PackageX strokeWidth={1.5} className="size-5" />} title="Không quản lý tồn kho" />
      </div>
    );
  }
  if (status === "loading") return <SkeletonRows rows={3} />;

  const known = new Set(depots.map((d) => d.id));
  const rows = [
    ...depots.map((d) => ({
      id: d.id,
      name: d.name,
      stock: product.stockByDepot.find((s) => s.depotId === d.id),
    })),
    // Stock held in a depot that the list no longer offers is still shown.
    ...product.stockByDepot
      .filter((s) => !known.has(s.depotId))
      .map((s) => ({ id: s.depotId, name: s.depotName, stock: s })),
  ];

  return (
    <div className="space-y-2">
      {status === "error" && (
        <Alert variant="error">
          Không tải được danh sách cửa hàng; chỉ hiển thị cửa hàng đã có số liệu tồn kho.
        </Alert>
      )}
      {rows.length === 0 ? (
        <div className={CARD}>
          <EmptyState icon={<Warehouse strokeWidth={1.5} className="size-5" />} title="Chưa có tồn kho" />
        </div>
      ) : (
        // A named, focusable region so a keyboard user can scroll the table sideways (axe
        // scrollable-region-focusable). `relative`: sr-only text inside an overflow container is
        // clipped only when the container is its containing block. The shared Table cannot give
        // its container a role or a tab stop yet (change P-1 is held), so its classes are repeated.
        <div
          role="region"
          tabIndex={0}
          aria-label={TABLE_LABEL}
          className="relative overflow-x-auto rounded-card border border-line bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table className="w-full text-sm text-text">
            <caption className="sr-only">{TABLE_LABEL}</caption>
            <thead>
              <tr className="h-row border-b border-line">
                <Th className="whitespace-nowrap">Cửa hàng</Th>
                {COLUMNS.map(([key, label]) => (
                  <Th key={key} numeric className="whitespace-nowrap">
                    {label}
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <Tr key={row.id}>
                  <Th scope="row" className="min-w-32 bg-transparent py-2 wrap-anywhere text-text">
                    {row.name}
                  </Th>
                  {COLUMNS.map(([key]) => (
                    <Td key={key} numeric className="py-2">
                      {formatQty(row.stock?.[key] ?? 0)}
                    </Td>
                  ))}
                </Tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
