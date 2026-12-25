"use client";

/**
 * SupplierProductForm — SCR-023. EP-029 (supplier picker), EP-036 (product picker),
 * EP-037 (save). AC-018-30..41, AC-018-48.
 */
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Table, TBody, THead, Td, Th, Tr } from "@/components/ui/table";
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

/** The one card: a raised surface with one padding. */
const CARD = "min-w-0 space-y-4 rounded-card border border-line bg-surface-card p-4 sm:p-5";
const LABEL = "text-sm font-medium text-text-2";
/** Radio: the shared checkbox look (accent, ring) on a 36 px click target, as in the customer form. */
const RADIO_LABEL = "inline-flex min-h-row cursor-pointer items-center gap-2 text-base text-text";
const RADIO =
  "size-4 accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1";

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

  return (
    <PageContainer
      title="Thêm sản phẩm nhà cung cấp"
      breadcrumbs={[
        { label: "Nhà cung cấp", href: "/products/suppliers" },
        { label: "Sản phẩm nhà cung cấp", href: LIST_PATH },
        { label: "Thêm mới" },
      ]}
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-4">
        {submitError && <Alert variant="error">{submitError}</Alert>}
        {/* The message holds the supplier's name: a long unbroken name wraps inside the banner. */}
        {success && (
          <Alert variant="success">
            <span className="wrap-anywhere">{success}</span>
          </Alert>
        )}
        <section aria-labelledby="spf-card-info" className={CARD}>
          <h3 id="spf-card-info" className="text-lg font-medium text-text">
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
            <h4 id="spf-selected-title" className={`mb-1 ${LABEL}`}>
              Sản phẩm đã chọn
            </h4>
            {/* A `ul` with role="alert" lost its list role, so axe flagged its `li` children (rule listitem): the messages are paragraphs. */}
            {productErrors.length > 0 && (
              <div id="spf-selected-errors" role="alert" className="mb-1 space-y-1 text-xs text-danger">
                {productErrors.map((m, i) => (
                  <p key={i}>{m}</p>
                ))}
              </div>
            )}
            {/* The shared Table: a named, focusable, `relative` scroll region around the table (R-4). */}
            <Table
              label="Sản phẩm đã chọn"
              aria-labelledby="spf-selected-title"
              aria-describedby={productErrors.length > 0 ? "spf-selected-errors" : undefined}
            >
              <THead>
                <tr className="h-row border-b border-line">
                  <Th>Mã</Th>
                  <Th>Tên</Th>
                  <Th className="w-12">
                    <span className="sr-only">Xóa</span>
                  </Th>
                </tr>
              </THead>
              <TBody>
                {selected.length === 0 ? (
                  <tr>
                    <Td colSpan={3} className="py-4 text-center text-text-2">
                      Chưa chọn sản phẩm nào
                    </Td>
                  </tr>
                ) : (
                  selected.map((p) => (
                    <Tr
                      key={p.id}
                      data-conflict={conflictCodes.includes(p.code) ? "true" : undefined}
                      className={conflictCodes.includes(p.code) ? "bg-danger-tint" : undefined}
                    >
                      <Td code className="whitespace-nowrap text-text-2">
                        {p.code}
                      </Td>
                      <Td className="min-w-40 wrap-anywhere">{p.name}</Td>
                      <Td className="text-right">
                        <IconButton
                          aria-label={`Bỏ chọn ${p.code}`}
                          className="hover:text-danger"
                          icon={<Trash2 aria-hidden="true" strokeWidth={1.5} className="size-4" />}
                          onClick={() => removeProduct(p.id)}
                        />
                      </Td>
                    </Tr>
                  ))
                )}
              </TBody>
            </Table>
          </div>
          <fieldset>
            <legend className={`mb-1 ${LABEL}`}>Sau khi lưu</legend>
            <div className="flex flex-wrap gap-x-6">
              <label className={RADIO_LABEL}>
                <input
                  type="radio"
                  name="after-save"
                  className={RADIO}
                  checked={afterSave === "continue"}
                  onChange={() => setAfterSave("continue")}
                />
                Tiếp tục thêm
              </label>
              <label className={RADIO_LABEL}>
                <input
                  type="radio"
                  name="after-save"
                  className={RADIO}
                  checked={afterSave === "list"}
                  onChange={() => setAfterSave("list")}
                />
                Xem danh sách
              </label>
            </div>
          </fieldset>
        </section>

        <div className="flex flex-wrap gap-3">
          {/* "Lưu" was green and takes the accent (OQ-287-6). */}
          <Button type="submit" variant="primary" loading={submitting}>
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
