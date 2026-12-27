"use client";

/**
 * PaymentField: the four payment methods as radios, exactly one selected at any time
 * (BR-075, AC-021-65). The labels come from the channel setting.
 */
import React, { useId } from "react";
import type { PaymentMethod, PosAmountLabels } from "./pos-state";

export const PAYMENT_METHODS: PaymentMethod[] = ["cash", "bankTransfer", "card", "other"];

export interface PaymentFieldProps {
  labels: Pick<PosAmountLabels, "payment" | "paymentGroup">;
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  disabled?: boolean;
}

export function PaymentField({ labels, value, onChange, disabled = false }: PaymentFieldProps) {
  const name = useId();
  return (
    <fieldset className="flex min-w-0 flex-col gap-1" disabled={disabled}>
      <legend className="mb-1 text-sm font-medium text-text-2">{labels.paymentGroup}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {PAYMENT_METHODS.map((method) => (
          <label key={method} className="flex cursor-pointer items-center gap-2 text-base text-text">
            <input
              type="radio"
              name={name}
              value={method}
              checked={value === method}
              onChange={() => onChange(method)}
              className="size-4 accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {labels.payment[method]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
