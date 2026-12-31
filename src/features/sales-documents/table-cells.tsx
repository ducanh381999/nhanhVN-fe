/**
 * Cells shared by the invoice list and the order list (ADR-037 D-2, extracted from SalesInvoiceTable
 * without a change of output): the product with its image, and the payment method icon with the amount.
 */
import React from "react";
import { Banknote, CreditCard, Image as ImageIcon, Landmark, Wallet } from "lucide-react";
import { ProductImage } from "@/features/product-detail/ProductImage";

const PAYMENT: Record<string, { label: string; Icon: typeof Banknote }> = {
  cash: { label: "Tiền mặt", Icon: Banknote },
  bankTransfer: { label: "Chuyển khoản", Icon: Landmark },
  card: { label: "Quẹt thẻ", Icon: CreditCard },
  other: { label: "Khác", Icon: Wallet },
};

/** The four fields of a line that the product cell draws; both the invoice line and the order line have them. */
export interface ProductCellLine {
  imageFileId: string | null;
  imageUrl: string | null;
  productName: string;
  productCode: string;
}

/** Thumbnail (or a placeholder), the line's product name and its code. */
export function ProductCell({ line }: { line: ProductCellLine }) {
  return (
    <div className="flex items-center gap-3">
      <ProductImage
        fileId={line.imageFileId}
        imageUrl={line.imageUrl}
        alt=""
        className="size-10 shrink-0 rounded-control object-cover"
        placeholder={() => (
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-raised text-text-3"
          >
            <ImageIcon strokeWidth={1.5} className="size-5" />
          </span>
        )}
      />
      <div className="min-w-0">
        <span className="block wrap-anywhere">{line.productName}</span>
        <span className="block font-mono text-xs tabular-nums text-text-3">{line.productCode}</span>
      </div>
    </div>
  );
}

/** The icon of the payment method (its name is read aloud, not shown) and the amount; an unknown method reads as "Khác". */
export function PaymentAmount({ method, amount }: { method: string; amount: string }) {
  const known = PAYMENT[method] ?? PAYMENT.other;
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <known.Icon aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0 text-text-2" />
      <span className="sr-only">{known.label}: </span>
      <span>{amount}</span>
    </span>
  );
}
