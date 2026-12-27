"use client";

/**
 * SummaryPanel: the totals and the save of SCR-031 (AC-021-55..-66, -74, -75, -80): NV Bán hàng,
 * Tổng tiền, Chiết khấu (F6) in % or đ, a disabled Coupon, Tổng thanh toán, Khách thanh toán (F8)
 * with its fill arrow, Tiền thừa, the payment method, Ghi chú and "Lưu (F9)". Every amount shown
 * comes from `calc.ts`; the server repeats the computation (AC-021-84).
 */
import React, { useId, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { balanceAmount, changeAmount, MAX_NOTE_LENGTH, parseDigits, parsePercent, type CalcResult, type Discount } from "./calc";
import { formatAmount } from "./format";
import { PaymentField } from "./PaymentField";
import { resolveAmountLabels, type PaymentMethod, type PaymentPolicy, type PosInvoice, type PosLabels } from "./pos-state";

export interface SummaryNotice {
  kind: "success" | "error";
  message: string;
  /** What "Thử lại" does: save the same invoice again (network, server) or ask the Số tồn again (stock refusal). */
  retry?: "save" | "stock";
}

export interface SummaryPanelProps {
  labels: PosLabels;
  invoice: PosInvoice;
  calc: CalcResult;
  users: { id: string; name: string }[];
  /** EP-061 failed: the list falls back to the signed-in user. */
  usersFailed: boolean;
  /** Field errors as text, by field name. */
  errors: Partial<
    Record<
      | "salespersonUserId"
      | "note"
      | "customerPaid"
      | "invoiceDiscount"
      | "lines"
      | "amount"
      // Shown by the customer tab, not by this panel (customer of the invoice and the contract fields).
      | "customerId"
      | "contractNumber"
      | "contractDate",
      string
    >
  >;
  pending: boolean;
  saveDisabled: boolean;
  /** Why Lưu is off, shown under it. */
  saveHint: string | null;
  notice: SummaryNotice | null;
  onDiscount: (d: Discount | null) => void;
  /** The typed invoice discount does not pass its check (the previous valid value is still applied). */
  onDiscountDraftInvalid: (invalid: boolean) => void;
  onMethod: (m: PaymentMethod) => void;
  onPaid: (amount: number | null) => void;
  onFillPaid: () => void;
  onNote: (note: string) => void;
  onSalesperson: (userId: string | null) => void;
  onSave: () => void;
  onRetry: (kind: "save" | "stock") => void;
  discountRef?: React.Ref<HTMLInputElement>;
  paidRef?: React.Ref<HTMLInputElement>;
  /** Changes with every new invoice so the typed discount starts empty. */
  resetKey: number;
  /** "partial" shows the read-only Còn nợ row and empties Khách thanh toán to 0 (AC-022-53, -58). Default "full". */
  paymentPolicy?: PaymentPolicy;
  /** Controls shown disabled beside Lưu, with the channel's "unsupported" hint (AC-022-73). */
  disabledExtras?: string[];
}

export function SummaryPanel(props: SummaryPanelProps) {
  const { labels, invoice, calc, users, usersFailed, errors, pending, saveDisabled, saveHint, notice } = props;
  const { onSave, onRetry, onFillPaid, onPaid, onNote, onMethod, onSalesperson, paidRef } = props;
  const text = resolveAmountLabels(labels);
  const ids ={ sales: useId(), note: useId(), paid: useId(), noteErr: useId(), paidErr: useId(), salesErr: useId() };
  const partial = props.paymentPolicy === "partial";
  const change = changeAmount(invoice, calc.totalAmount, props.paymentPolicy);
  const balance = balanceAmount(invoice, calc.totalAmount);
  const noteLength = invoice.note.trim().length;

  return (
    <section aria-label={text.total} className="flex flex-col gap-3 rounded-card border border-line bg-surface-card p-4">
      {notice && (
        <Alert
          variant={notice.kind}
          action={
            notice.retry ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={pending}
                onClick={() => notice.retry && onRetry(notice.retry)}
              >
                {notice.retry === "stock" ? text.recheckStock : text.retry}
              </Button>
            ) : undefined
          }
        >
          {notice.message}
        </Alert>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor={ids.sales} className="text-sm font-medium text-text-2">
          {text.salesperson}
        </label>
        <Select
          id={ids.sales}
          options={users.map((u) => ({ value: u.id, label: u.name }))}
          placeholder={text.salespersonPlaceholder}
          value={invoice.salespersonUserId ?? ""}
          aria-invalid={errors.salespersonUserId ? true : undefined}
          aria-describedby={errors.salespersonUserId ? ids.salesErr : undefined}
          onChange={(v) => onSalesperson((v as string) === "" ? null : (v as string))}
        />
        {usersFailed && <p className="text-xs text-text-2">{text.usersError}</p>}
        <FieldError id={ids.salesErr} message={errors.salespersonUserId} />
      </div>

      <dl className="flex flex-col gap-2">
        <Row label={text.subtotal} value={formatAmount(calc.subtotal)} />
      </dl>

      <InvoiceDiscountField
        // A new invoice (after a save) starts with an empty field.
        key={props.resetKey}
        text={text}
        subtotal={calc.subtotal}
        invalid={calc.invoiceDiscountInvalid}
        serverError={errors.invoiceDiscount}
        onDiscount={props.onDiscount}
        onDraftInvalid={props.onDiscountDraftInvalid}
        inputRef={props.discountRef}
      />

      <div className="flex flex-col gap-1">
        <label htmlFor={`${ids.sales}-coupon`} className="text-sm font-medium text-text-2">
          {text.coupon}
        </label>
        <input
          id={`${ids.sales}-coupon`}
          type="text"
          disabled
          placeholder={labels.unsupported}
          className={inputClasses("md")}
        />
      </div>

      <dl className="flex flex-col gap-2 border-t border-line pt-3">
        <Row label={text.total} value={formatAmount(calc.totalAmount)} strong />
      </dl>

      <PaymentField labels={text} value={invoice.paymentMethod} onChange={onMethod} />

      <div className="flex flex-col gap-1">
        <label htmlFor={ids.paid} className="text-sm font-medium text-text-2">
          {text.paid}
        </label>
        <div className="flex items-center gap-2">
          <input
            id={ids.paid}
            ref={paidRef}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={invoice.customerPaid === null ? "" : formatAmount(invoice.customerPaid)}
            aria-invalid={errors.customerPaid ? true : undefined}
            aria-describedby={errors.customerPaid ? ids.paidErr : undefined}
            className={inputClasses("md", "text-right font-mono tabular-nums")}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "");
              if (digits === "") return onPaid(null);
              const n = parseDigits(digits);
              if (n !== null) onPaid(n);
            }}
          />
          <Button
            variant="secondary"
            size="md"
            aria-label={text.fillPaid}
            title={text.fillPaid}
            onClick={onFillPaid}
            leftIcon={<ArrowLeft aria-hidden="true" strokeWidth={1.5} className="size-4" />}
          />
        </div>
        <FieldError id={ids.paidErr} message={errors.customerPaid} />
      </div>

      <dl className="flex flex-col gap-2">
        {partial && <Row label={text.balance} value={formatAmount(balance)} />}
        <Row label={text.change} value={formatAmount(change)} />
      </dl>

      <div className="flex flex-col gap-1">
        <label htmlFor={ids.note} className="text-sm font-medium text-text-2">
          {text.note}
        </label>
        <textarea
          id={ids.note}
          rows={2}
          value={invoice.note}
          aria-invalid={errors.note ? true : undefined}
          aria-describedby={errors.note ? ids.noteErr : undefined}
          className={inputClasses("md", "h-auto py-2")}
          onChange={(e) => onNote(e.target.value)}
        />
        <p className="text-right text-xs text-text-3 tabular-nums">{`${noteLength} / ${MAX_NOTE_LENGTH}`}</p>
        <FieldError id={ids.noteErr} message={errors.note} />
      </div>

      <FieldError message={errors.lines} />
      <FieldError message={errors.amount} />

      <div className="flex flex-col gap-1">
        <Button
          variant="primary"
          size="lg"
          loading={pending}
          disabled={saveDisabled || pending}
          onClick={onSave}
        >
          {text.save}
        </Button>
        {props.disabledExtras?.map((name) => (
          <Button key={name} variant="secondary" size="md" disabled title={labels.unsupported}>
            {name}
          </Button>
        ))}
        {saveHint && !pending && <p className="text-xs text-text-2">{saveHint}</p>}
      </div>
    </section>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm text-text-2">{label}</dt>
      <dd className={strong ? "font-mono text-lg font-medium tabular-nums" : "font-mono tabular-nums"}>{value}</dd>
    </div>
  );
}

function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs text-danger">
      {message}
    </p>
  );
}

interface InvoiceDiscountFieldProps {
  text: ReturnType<typeof resolveAmountLabels>;
  subtotal: number;
  invalid: boolean;
  serverError?: string;
  onDiscount: (d: Discount | null) => void;
  onDraftInvalid: (invalid: boolean) => void;
  inputRef?: React.Ref<HTMLInputElement>;
}

/** Chiết khấu (F6): the value applies as it is typed when it is valid; an invalid one changes nothing (AC-021-56). */
function InvoiceDiscountField({
  text,
  subtotal,
  invalid,
  serverError,
  onDiscount,
  onDraftInvalid,
  inputRef,
}: InvoiceDiscountFieldProps) {
  const id = useId();
  const errId = `${id}-err`;
  const [draft, setDraft] = useState("");
  const [type, setType] = useState<Discount["type"]>("percent");
  const [error, setError] = useState<string | null>(null);

  function update(nextDraft: string, nextType: Discount["type"]) {
    setDraft(nextDraft);
    setType(nextType);
    const t = nextDraft.trim();
    let failure: string | null = null;
    let value: number | null = 0;
    if (t !== "") {
      if (nextType === "percent") {
        value = parsePercent(t);
        if (value === null || value > 100) failure = text.errors.discountPercent;
      } else {
        value = parseDigits(t);
        if (value === null || value > subtotal) failure = text.errors.discountAmount;
      }
    }
    setError(failure);
    onDraftInvalid(failure !== null);
    if (failure !== null) return;
    onDiscount(value === null || value === 0 ? null : { type: nextType, value });
  }

  const shown = error ?? (invalid ? text.errors.discountOver : (serverError ?? null));
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text-2">
        {text.invoiceDiscount}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          ref={inputRef}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={draft}
          aria-invalid={shown ? true : undefined}
          aria-describedby={shown ? errId : undefined}
          className={inputClasses("md", "text-right font-mono tabular-nums")}
          onChange={(e) => update(e.target.value, type)}
        />
        <div className="w-20 shrink-0">
          <Select
            aria-label={text.discountTypeLabel}
            options={[
              { value: "percent", label: text.percentSign },
              { value: "amount", label: text.amountSign },
            ]}
            value={type}
            onChange={(v) => update(draft, v as Discount["type"])}
          />
        </div>
      </div>
      <FieldError id={errId} message={shown ?? undefined} />
    </div>
  );
}
