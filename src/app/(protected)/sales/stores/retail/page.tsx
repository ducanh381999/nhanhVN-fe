import { SalesInvoiceListScreen } from "@/features/sales-documents/SalesInvoiceListScreen";
import { RETAIL_CHANNEL } from "@/features/retail-sales/retail-channel";

/** SCR-029: the retail invoice list. The route sits behind the (protected) layout (AC-021-39). */
export default function RetailInvoicesPage() {
  return <SalesInvoiceListScreen config={RETAIL_CHANNEL} />;
}
