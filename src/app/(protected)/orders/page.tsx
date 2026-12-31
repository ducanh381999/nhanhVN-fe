import { OrderListScreen } from "@/features/orders/OrderListScreen";
import { parseOrderLink } from "@/features/orders/order-filter-state";

/**
 * SCR-034, Đơn hàng > Danh sách đơn hàng. The dashboard card opens `/orders?status=<code>&depotId=<id>`
 * (BR-129, AC-023-24). A status that is not one of the 18 codes, or a store id that is not a uuid, is
 * ignored. Both go to the screen as props, and the screen is keyed by them, so following another link
 * while the list is open starts it again from the new link's values. The protected layout above
 * sends a visitor without a session to /login (AC-023-74).
 */
export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { status, depotId } = parseOrderLink(await searchParams);
  return <OrderListScreen key={`${status ?? ""}|${depotId ?? ""}`} initialStatus={status} initialDepotId={depotId} />;
}
