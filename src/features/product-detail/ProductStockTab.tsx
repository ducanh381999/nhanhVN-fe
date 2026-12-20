"use client";

/** Tab "Tồn kho": one row per store, a store without stock shows 0 (AC-020-60). */
import React from "react";
import { Spinner } from "@/components/ui/spinner";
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

export function ProductStockTab({ product }: { product: ProductDetail }) {
  const { depots, status } = useDepotFilter();

  if (product.productType === "service") {
    return <p className="text-sm text-gray-600">Không quản lý tồn kho</p>;
  }
  if (status === "loading") return <Spinner />;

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
        <p role="alert" className="text-sm text-danger-700">
          Không tải được danh sách cửa hàng; chỉ hiển thị cửa hàng đã có số liệu tồn kho.
        </p>
      )}
      {rows.length === 0 ? (
        <p className="text-sm text-gray-600">Chưa có tồn kho</p>
      ) : (
        <div className="overflow-x-auto rounded border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <caption className="sr-only">Tồn kho theo cửa hàng</caption>
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                <th scope="col" className="px-3 py-2 text-left">Cửa hàng</th>
                {COLUMNS.map(([key, label]) => (
                  <th key={key} scope="col" className="px-3 py-2 text-right">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-gray-100">
                  <th scope="row" className="px-3 py-2 text-left font-medium text-gray-900">{row.name}</th>
                  {COLUMNS.map(([key]) => (
                    <td key={key} className="px-3 py-2 text-right tabular-nums text-gray-700">
                      {formatQty(row.stock?.[key] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
