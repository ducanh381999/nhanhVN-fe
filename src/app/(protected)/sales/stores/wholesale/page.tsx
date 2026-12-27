import { SalesInvoiceListScreen } from "@/features/sales-documents/SalesInvoiceListScreen";
import { WHOLESALE_CHANNEL } from "@/features/wholesale-sales/wholesale-channel";

/** SCR-032: the wholesale invoice list. The route sits behind the (protected) layout (AC-022-1). */
export default function WholesaleInvoicesPage() {
  return <SalesInvoiceListScreen config={WHOLESALE_CHANNEL} />;
}
