"use client";

/**
 * OrderTable: the order list of SCR-034 (REQ-023 phase O1, technical-design §26.5).
 * One row group per order with one sub-row per line (BR-118). It takes data and callbacks as props and
 * fetches nothing; the page (T-366) owns the request, the sort order and the paging.
 * AC-023-4, 58..65, 67..73, 75, 77.
 */
import React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Banknote, Check, MessageSquare, Truck, type LucideIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, THead, Td, Th, Tr } from "@/components/ui/table";
import { Tag } from "@/components/ui/tag";
import type { ApiError } from "@/lib/api/client";
import { toNumber } from "@/lib/format/number";
import { formatAmount } from "@/features/sales-documents/format";
import { PaymentAmount, ProductCell } from "@/features/sales-documents/table-cells";
import { formatCreatedAt } from "./format";
import { StatusBadge } from "./StatusBadge";
import type { OrderListItem, OrderListLine, OrderNextStatus, OrderSort } from "./types";

const TABLE_NAME = "Danh sách đơn hàng";
const LOADING_SUFFIX = " (đang tải)";
const LOAD_ERROR = "Không tải được danh sách đơn hàng.";
const EMPTY_BANNER = "Không tìm thấy dữ liệu";
const STOCK_ISSUED_TAG = "ĐÃ XUẤT TỒN";

/** Rows have the height of their content: a line carries a thumbnail and two text lines. */
const ROW = "h-auto align-top";
const CELL = "py-2";
const COLUMN_COUNT = 9;

export interface OrderTableProps {
  status: "loading" | "success" | "error";
  items: OrderListItem[];
  error: ApiError | null;
  onRetry: () => void;
  /** The sort of the list now: `number` shows ascending, `-number` descending, `-createdAt` neither. */
  sort: OrderSort;
  /** The press on the ID header. The caller decides the next order (ascending, descending, ascending). */
  onSortById: () => void;
  /** An entry of a row's status menu was chosen; the caller opens the confirmation. */
  onChangeStatus: (order: OrderListItem, next: OrderNextStatus) => void;
}

function ariaSortOf(sort: OrderSort): "ascending" | "descending" | "none" {
  if (sort === "number") return "ascending";
  if (sort === "-number") return "descending";
  return "none";
}

export function OrderTable({ status, items, error, onRetry, sort, onSortById, onChangeStatus }: OrderTableProps) {
  if (status === "error") {
    return (
      <Alert
        variant="error"
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Thử lại
          </Button>
        }
      >
        <p>{LOAD_ERROR}</p>
        {error?.problem?.traceId && <p className="mt-1 font-mono text-xs text-text-2">Trace: {error.problem.traceId}</p>}
      </Alert>
    );
  }

  const loading = status === "loading";
  const empty = status === "success" && items.length === 0;
  const name = loading ? `${TABLE_NAME}${LOADING_SUFFIX}` : TABLE_NAME;

  return (
    <>
      {/* AC-023-72: the banner sits above the table; the header stays and the body is empty. */}
      {empty && <Alert variant="warning">{EMPTY_BANNER}</Alert>}
      <Table label={name} aria-busy={loading || undefined}>
        <caption className="sr-only">{name}</caption>
        <THead>
          <tr className="h-row border-b border-line">
            <Th aria-sort={ariaSortOf(sort)} className="whitespace-nowrap">
              <SortButton sort={sort} onClick={onSortById} />
            </Th>
            <Th className="whitespace-nowrap">Khách hàng</Th>
            <Th className="whitespace-nowrap">Sản phẩm</Th>
            <Th numeric className="whitespace-nowrap">
              Giá
            </Th>
            <Th numeric className="whitespace-nowrap">
              SL
            </Th>
            <IconHeader Icon={Truck} name="Hãng vận chuyển" />
            <IconHeader Icon={Banknote} name="Thanh toán" />
            <IconHeader Icon={MessageSquare} name="Ghi chú" />
            <IconHeader Icon={Check} name="Trạng thái" />
          </tr>
        </THead>
        {loading ? (
          <TBody>
            {Array.from({ length: 5 }, (_, i) => (
              <Tr key={i} className="h-14">
                {Array.from({ length: COLUMN_COUNT }, (__, j) => (
                  <Td key={j} className={CELL}>
                    <Skeleton className="h-4 w-full" />
                  </Td>
                ))}
              </Tr>
            ))}
          </TBody>
        ) : (
          items.map((order) => <OrderGroup key={order.id} order={order} onChangeStatus={onChangeStatus} />)
        )}
      </Table>
    </>
  );
}

/** The ID header: a native button, so Enter and Space press it; the state is read from `aria-sort` of the header. */
function SortButton({ sort, onClick }: { sort: OrderSort; onClick: () => void }) {
  const Icon = sort === "number" ? ArrowUp : sort === "-number" ? ArrowDown : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={onClick}
      title="Sắp xếp theo ID"
      className="inline-flex items-center gap-1 rounded-control font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      ID
      <Icon aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0" />
    </button>
  );
}

/** A column with an icon as its visible header; its name is read aloud and shown as a hint (AC-023-77). */
function IconHeader({ Icon, name }: { Icon: LucideIcon; name: string }) {
  return (
    <Th title={name} className="text-center">
      <Icon aria-hidden="true" strokeWidth={1.5} className="mx-auto size-4" />
      <span className="sr-only">{name}</span>
    </Th>
  );
}

/** One order: one sub-row per line; the order-level cells sit on the first sub-row and span all of them (BR-118). */
function OrderGroup({ order, onChangeStatus }: { order: OrderListItem } & Pick<OrderTableProps, "onChangeStatus">) {
  // An order with no line cannot exist; it still gets one row so that its cells are not lost.
  const lines: (OrderListLine | null)[] = order.lines.length > 0 ? order.lines : [null];
  const span = lines.length;

  return (
    <TBody className="border-b border-line last:border-b-0">
      {lines.map((line, index) => (
        <Tr key={line ? String(line.lineNo) : "no-line"} className={ROW}>
          {index === 0 && (
            <>
              <Td rowSpan={span} className={`${CELL} min-w-28 align-top`}>
                <IdCell order={order} />
              </Td>
              <Td rowSpan={span} className={`${CELL} min-w-36 align-top`}>
                <CustomerCell order={order} />
              </Td>
            </>
          )}
          <Td className={`${CELL} min-w-56`}>{line && <ProductCell line={line} />}</Td>
          <Td numeric className={CELL}>
            {line && <PriceCell line={line} />}
          </Td>
          <Td numeric className={CELL}>
            {line && formatAmount(line.quantity)}
          </Td>
          {index === 0 && (
            <>
              {/* The carrier is empty in O1: the order has no carrier data until O3 (BR-122). */}
              <Td rowSpan={span} className={`${CELL} min-w-20 align-top`} />
              <Td numeric rowSpan={span} className={`${CELL} min-w-32 align-top`}>
                <PaymentCell order={order} />
              </Td>
              <Td rowSpan={span} className={`${CELL} max-w-64 min-w-40 align-top`}>
                {order.note && <span className="block whitespace-pre-wrap wrap-anywhere">{order.note}</span>}
              </Td>
              <Td rowSpan={span} className={`${CELL} min-w-36 align-top`}>
                <StatusBadge
                  status={order.status}
                  name={order.statusName}
                  orderNumber={order.number}
                  nextStatuses={order.nextStatuses}
                  onSelect={(next) => onChangeStatus(order, next)}
                />
              </Td>
            </>
          )}
        </Tr>
      ))}
    </TBody>
  );
}

/** The ID in bold, the creation time, the store and the read-only tag (BR-119, BR-125). All plain text. */
function IdCell({ order }: { order: OrderListItem }) {
  return (
    <>
      <span className="block font-semibold tabular-nums">{String(order.number)}</span>
      <time dateTime={order.createdAt} className="block text-xs tabular-nums text-text-3">
        {formatCreatedAt(order.createdAt)}
      </time>
      <span className="block wrap-anywhere text-text-2">{order.depotName}</span>
      {order.stockIssued && <Tag label={STOCK_ISSUED_TAG} variant="primary" className="mt-1" />}
    </>
  );
}

/** The phone, then the name saved on the order; a walk-in order (customer null) has an empty cell (BR-120). */
function CustomerCell({ order }: { order: OrderListItem }) {
  const customer = order.customer;
  if (!customer) return null;
  return (
    <>
      {customer.phone && <span className="block tabular-nums">{customer.phone}</span>}
      <span className="block wrap-anywhere text-text-2">{customer.name}</span>
    </>
  );
}

/** The saved unit price and, in red under it, the line's share of the order discount when there is one (BR-121). */
function PriceCell({ line }: { line: OrderListLine }) {
  const share = toNumber(line.allocatedDiscountAmount);
  return (
    <>
      <span>{formatAmount(line.unitPrice)}</span>
      {share > 0 && (
        <span className="block text-xs text-danger">
          <span className="sr-only">Chiết khấu phân bổ: </span>
          <span>{`- ${formatAmount(share)}`}</span>
        </span>
      )}
    </>
  );
}

/**
 * The red order discount, the method icon with the total payable, and the unpaid balance (BR-121).
 * An order with no stored method shows the amount without an icon.
 */
function PaymentCell({ order }: { order: OrderListItem }) {
  const discount = toNumber(order.orderDiscountAmount);
  const balance = toNumber(order.balanceAmount);
  const total = formatAmount(order.totalAmount);
  return (
    <>
      {discount > 0 && (
        <span className="block text-xs text-danger">
          <span className="sr-only">Giảm giá đơn hàng: </span>
          <span>{`- ${formatAmount(discount)}`}</span>
        </span>
      )}
      {order.paymentMethod ? <PaymentAmount method={order.paymentMethod} amount={total} /> : <span>{total}</span>}
      {balance > 0 && <span className="block text-xs font-medium text-text-2">{`Còn nợ ${formatAmount(balance)}`}</span>}
    </>
  );
}
