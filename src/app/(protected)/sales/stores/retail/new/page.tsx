import { PosScreen } from "@/features/sales-documents/PosScreen";
import { RETAIL_POS_CHANNEL } from "@/features/retail-sales/retail-channel";

/** SCR-031: create a retail invoice. The route sits behind the (protected) layout. */
export default function RetailNewInvoicePage() {
  return <PosScreen config={RETAIL_POS_CHANNEL} />;
}
