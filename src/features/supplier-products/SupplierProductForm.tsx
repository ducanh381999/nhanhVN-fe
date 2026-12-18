"use client";

/**
 * SupplierProductForm — SCR-023. EP-029 (supplier picker), EP-036 (product picker),
 * EP-037 (save). AC-018-30..41, AC-018-48.
 */
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import type { SupplierListItem } from "@/features/suppliers/types";
import { useApiClient } from "@/lib/api/use-api-client";
import type { ApiError } from "@/lib/api/client";
import { ConfirmDialog } from "./ConfirmDialog";
import { ProductPicker } from "./ProductPicker";
import { SupplierPicker } from "./SupplierPicker";
import { createSupplierProducts } from "./supplier-products-api";
import type { SelectableProduct } from "./types";

type AfterSave = "continue" | "list";

const LIST_PATH = "/products/supplier-products";

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function firstMessages(v: string[] | string | undefined): string[] {
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

export function SupplierProductForm() {
  const router = useRouter();
  const client = useApiClient();

  const [supplier, setSupplier] = useState<SupplierListItem | null>(null);
  const [pendingSupplier, setPendingSupplier] = useState<{ next: SupplierListItem | null } | null>(null);
  const [selected, setSelected] = useState<SelectableProduct[]>([]);
  const [afterSave, setAfterSave] = useState<AfterSave>("continue");
  const [reloadKey, setReloadKey] = useState(0);

  const [supplierError, setSupplierError] = useState<string | null>(null);
  const [productErrors, setProductErrors] = useState<string[]>([]);
  const [conflictCodes, setConflictCodes] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function clearMessages() {
    setSupplierError(null);
    setProductErrors([]);
    setConflictCodes([]);
    setSubmitError(null);
    setSuccess(null);
  }

  function applySupplier(next: SupplierListItem | null) {
    setSupplier(next);
    setSelected([]);
    clearMessages();
  }

  function handleSupplierChange(next: SupplierListItem | null) {
    if (next?.id === supplier?.id) return;
    // AC-018-41: changing the supplier discards the selection, so ask first.
    if (selected.length > 0) setPendingSupplier({ next });
    else applySupplier(next);
  }

  function addProduct(p: SelectableProduct) {
    setSelected((cur) => (cur.some((x) => x.id === p.id) ? cur : [...cur, p]));
    setProductErrors([]);
    setConflictCodes([]);
    setSuccess(null);
  }

  function removeProduct(id: string) {
    setSelected((cur) => cur.filter((x) => x.id !== id));
    setConflictCodes([]);
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (submitting) return;
    clearMessages();
    let invalid = false;
    if (!supplier) {
      setSupplierError("Vui lòng chọn nhà cung cấp.");
      invalid = true;
    }
    if (selected.length === 0) {
      setProductErrors(["Vui lòng chọn ít nhất một sản phẩm."]);
      invalid = true;
    }
    if (invalid || !supplier) return;

    setSubmitting(true);
    try {
      const result = await createSupplierProducts(client, {
        supplierId: supplier.id,
        productIds: selected.map((p) => p.id),
      });
      if (afterSave === "list") {
        router.push(LIST_PATH);
        return;
      }
      const count = result?.items?.length ?? selected.length;
      setSelected([]);
      setReloadKey((k) => k + 1);
      setSuccess(`Đã lưu ${count} sản phẩm cho nhà cung cấp "${supplier.name}".`);
    } catch (err) {
      const ae = err as ApiError;
      const server = ae.problem?.errors;
      if ((ae.status === 400 || ae.status === 409) && server && Object.keys(server).length > 0) {
        const sup = firstMessages(server.supplierId);
        let prod = firstMessages(server.productIds);
        // 400 messages name products by id; show their codes instead.
        for (const p of selected) prod = prod.map((m) => m.split(p.id).join(p.code));
        setSupplierError(sup[0] ?? null);
        setProductErrors(prod);
        if (ae.status === 409) {
          setConflictCodes(
            selected
              .filter((p) => prod.some((m) => new RegExp(`(^|[\\s"'(])${escapeRe(p.code)}($|[\\s"'.,;:)])`).test(m)))
              .map((p) => p.code),
          );
        }
        if (sup.length === 0 && prod.length === 0) {
          setSubmitError("Không thể lưu. Vui lòng thử lại.");
        }
      } else {
        setSubmitError("Không thể lưu. Vui lòng thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const selectedIds = new Set(selected.map((p) => p.id));
  const cardClass = "rounded border border-gray-200 bg-white p-4 space-y-4";

  return (
    <PageContainer
      title="Thêm sản phẩm nhà cung cấp"
      breadcrumbs={[
        { label: "Nhà cung cấp", href: "/products/suppliers" },
        { label: "Sản phẩm nhà cung cấp", href: LIST_PATH },
        { label: "Thêm mới" },
      ]}
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        {submitError && (
          <div role="alert" className="mb-4 rounded border border-danger-200 bg-danger-50 px-4 py-2 text-sm text-danger-700">
            {submitError}
          </div>
        )}
        {success && (
          <div role="status" className="mb-4 rounded border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-800">
            {success}
          </div>
        )}
        <section aria-labelledby="spf-card-info" className={cardClass}>
          <h3 id="spf-card-info" className="text-base font-semibold text-gray-900">
            Thông tin
          </h3>
          <SupplierPicker
            required
            status="active"
            value={supplier}
            onChange={handleSupplierChange}
            error={supplierError}
          />
          <ProductPicker
            supplierId={supplier?.id ?? null}
            excludeIds={selectedIds}
            onSelect={addProduct}
            reloadKey={reloadKey}
          />
          <div>
            <h4 id="spf-selected-title" className="mb-1 text-sm font-medium text-gray-700">
              Sản phẩm đã chọn
            </h4>
            {productErrors.length > 0 && (
              <ul role="alert" className="mb-1 space-y-0.5 text-xs text-danger-600">
                {productErrors.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            )}
            <div className="overflow-x-auto rounded border border-gray-200">
              <table aria-labelledby="spf-selected-title" className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-600">
                    <th scope="col" className="px-3 py-2 text-left">Mã</th>
                    <th scope="col" className="px-3 py-2 text-left">Tên</th>
                    <th scope="col" className="w-12 px-3 py-2">
                      <span className="sr-only">Xóa</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {selected.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-gray-500">
                        Chưa chọn sản phẩm nào
                      </td>
                    </tr>
                  ) : (
                    selected.map((p) => (
                      <tr
                        key={p.id}
                        data-conflict={conflictCodes.includes(p.code) ? "true" : undefined}
                        className={`border-b border-gray-100 ${conflictCodes.includes(p.code) ? "bg-danger-50" : ""}`}
                      >
                        <td className="px-3 py-2 font-mono text-xs text-gray-700">{p.code}</td>
                        <td className="px-3 py-2 text-gray-800">{p.name}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            aria-label={`Bỏ chọn ${p.code}`}
                            className="rounded px-2 py-1 text-gray-600 hover:bg-gray-100 hover:text-danger-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                            onClick={() => removeProduct(p.id)}
                          >
                            <span aria-hidden="true">🗑</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-gray-700">Sau khi lưu</legend>
            <div className="flex gap-6 text-sm text-gray-700">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="after-save"
                  checked={afterSave === "continue"}
                  onChange={() => setAfterSave("continue")}
                />
                Tiếp tục thêm
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="after-save"
                  checked={afterSave === "list"}
                  onChange={() => setAfterSave("list")}
                />
                Xem danh sách
              </label>
            </div>
          </fieldset>
        </section>

        <div className="mt-6 flex gap-3">
          <Button
            type="submit"
            loading={submitting}
            className="bg-green-700 hover:bg-green-800 focus-visible:ring-green-600 disabled:bg-green-300"
          >
            Lưu
          </Button>
          <Button type="button" variant="secondary" disabled={submitting} onClick={() => router.push(LIST_PATH)}>
            Huỷ
          </Button>
        </div>
      </form>
      {pendingSupplier && (
        <ConfirmDialog
          title="Đổi nhà cung cấp"
          message="Đổi nhà cung cấp sẽ xóa danh sách sản phẩm đã chọn. Bạn có muốn tiếp tục?"
          confirmLabel="Tiếp tục"
          onCancel={() => setPendingSupplier(null)}
          onConfirm={() => {
            applySupplier(pendingSupplier.next);
            setPendingSupplier(null);
          }}
        />
      )}
    </PageContainer>
  );
}
