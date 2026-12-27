import { PosScreen } from "@/features/sales-documents/PosScreen";
import { WHOLESALE_POS_CHANNEL } from "@/features/wholesale-sales/wholesale-channel";

/** SCR-033: create a wholesale invoice. The route sits behind the (protected) layout. */
export default function WholesaleNewInvoicePage() {
  return <PosScreen config={WHOLESALE_POS_CHANNEL} />;
}
