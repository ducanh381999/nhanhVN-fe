"use client";

/**
 * PosScreen: the create-invoice screen SCR-031 of one sales channel (ADR-030). T-308: one invoice
 * tab, the store gate, product search and the line grid with Số tồn. T-309: editable lines,
 * discounts, live totals, payment, NV Bán hàng, note, "Lưu (F9)" through EP-058, hotkeys and the leave
 * confirmation. AC-021-40..-66, -74..-84, -85..-87, -95, -97, -98. The channel arrives as a prop;
 * nothing here names a channel. T-313: up to 10 invoices in tabs (AC-021-106..-110). `PosScreen` hosts
 * the tabs, the store, the leave guard and the close question; each tab is an `InvoicePanel` that stays
 * mounted (hidden while inactive) so its typed fields, errors and save attempt are its own.
 */
import React, { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from "react";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Select } from "@/components/ui/select";
import { useCurrentUser } from "@/features/auth/useCurrentUser";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { ConfirmDialog } from "@/features/supplier-products/ConfirmDialog";
import { useApiClient } from "@/lib/api/use-api-client";
import { businessToday } from "@/lib/format/date";
import { computeInvoice, validateInvoice, type SaveErrors } from "./calc";
import { CustomerQuickPanel } from "./CustomerQuickPanel";
import { LineItemGrid } from "./LineItemGrid";
import {
  buildCreateRequest,
  classifySaveError,
  createSalesInvoice,
  getStockAvailability,
  newRequestId,
  toPosProduct,
  type SalesProduct,
} from "./pos-api";
import {
  hasTabContent,
  hasUnsavedCustomer,
  initialTabsState,
  isOverStock,
  MAX_INVOICE_TABS,
  posTabsReducer,
  resolveAmountLabels,
  type PosAction,
  type PosTab,
  type PosTabsAction,
} from "./pos-state";
import type { PosChannelConfig } from "./channel";
import { PosTabs } from "./PosTabs";
import { ProductSearchBox } from "./ProductSearchBox";
import { listUserOptions, type ReferenceOption } from "./sales-invoices-api";
import { SummaryPanel, type SummaryNotice, type SummaryPanelProps } from "./SummaryPanel";
import { useLeaveGuard } from "./useLeaveGuard";
import { usePosHotkeys } from "./usePosHotkeys";

const tabBase =
  "px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const tabOn = "-mb-px border-b-2 border-accent font-medium text-text";
const tabOff = "text-text-3 disabled:cursor-not-allowed";

type PanelErrors = SummaryPanelProps["errors"];

/** AC-021-72: shown when Lưu is pressed with customer data that is neither loaded nor saved. */
const CUSTOMER_UNSAVED = "Hãy lưu khách hàng hoặc xóa thông tin khách hàng";

type UserOption = { id: string; name: string };

export function PosScreen({ config }: { config: PosChannelConfig }) {
  const { labels } = config;
  const text = resolveAmountLabels(labels);
  const client = useApiClient();
  const { user } = useCurrentUser();
  const { depotId, setDepotId, depots, status: depotsStatus } = useDepotFilter();
  const [state, tabsDispatch] = useReducer(posTabsReducer, undefined, initialTabsState);
  const [closing, setClosing] = useState<PosTab | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const [users, setUsers] = useState<ReferenceOption[]>([]);
  const [usersFailed, setUsersFailed] = useState(false);
  const panelBase = useId();

  // EP-061: NV Bán hàng options. A failure leaves the signed-in user as the one option.
  useEffect(() => {
    let cancelled = false;
    listUserOptions(client)
      .then((items) => {
        if (!cancelled) setUsers(items);
      })
      .catch(() => {
        if (!cancelled) setUsersFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [client]);

  const userOptions = useMemo(() => {
    const list = users.map((u) => ({ id: u.id, name: u.name }));
    if (user && !list.some((u) => u.id === user.id)) list.unshift({ id: user.id, name: user.username });
    return list;
  }, [users, user]);

  const tabName = (tab: PosTab) => `${labels.invoiceTab} ${tab.number}`;
  const tabId = (key: number) => `${panelBase}-tab-${key}`;
  const panelId = (key: number) => `${panelBase}-panel-${key}`;

  const leave = useLeaveGuard(state.tabs.some((t) => t.invoice.lines.length > 0));
  const dialogOpen = leave.pending !== null || closing !== null;

  const add = () => {
    if (state.tabs.length >= MAX_INVOICE_TABS) {
      setLimitHit(true);
      return;
    }
    setLimitHit(false);
    tabsDispatch({ type: "addTab" });
  };
  const close = (key: number) => {
    const tab = state.tabs.find((t) => t.key === key);
    if (!tab) return;
    setLimitHit(false);
    if (hasTabContent(tab.invoice)) setClosing(tab);
    else tabsDispatch({ type: "closeTab", key });
  };

  return (
    <PageContainer title={labels.title}>
      <PosTabs
        label={labels.title}
        tabs={state.tabs.map((t) => ({ key: t.key, name: tabName(t) }))}
        activeKey={state.activeKey}
        addLabel={text.tabs.add}
        closeLabel={text.tabs.close}
        limitMessage={limitHit ? text.tabs.limit.replace("{max}", String(MAX_INVOICE_TABS)) : null}
        tabId={tabId}
        panelId={panelId}
        onSelect={(key) => {
          setLimitHit(false);
          tabsDispatch({ type: "selectTab", key });
        }}
        onAdd={add}
        onClose={close}
      />

      {state.tabs.map((tab) => (
        <InvoicePanel
          key={tab.key}
          config={config}
          tab={tab}
          active={tab.key === state.activeKey}
          hotkeysEnabled={!dialogOpen}
          tabId={tabId(tab.key)}
          panelId={panelId(tab.key)}
          depotId={depotId}
          setDepotId={setDepotId}
          depots={depots}
          depotsLoading={depotsStatus === "loading"}
          userId={user?.id ?? null}
          userOptions={userOptions}
          usersFailed={usersFailed}
          tabsDispatch={tabsDispatch}
        />
      ))}

      {leave.pending !== null && (
        <ConfirmDialog
          title={text.leave.title}
          message={text.leave.message}
          confirmLabel={text.leave.confirm}
          onConfirm={leave.confirm}
          onCancel={leave.cancel}
        />
      )}
      {closing !== null && (
        <ConfirmDialog
          title={text.tabs.closeTitle}
          message={text.tabs.closeMessage.replace("{name}", tabName(closing))}
          confirmLabel={text.tabs.closeConfirm}
          onConfirm={() => {
            tabsDispatch({ type: "closeTab", key: closing.key });
            setClosing(null);
          }}
          onCancel={() => setClosing(null)}
        />
      )}
    </PageContainer>
  );
}

interface InvoicePanelProps {
  config: PosChannelConfig;
  tab: PosTab;
  active: boolean;
  hotkeysEnabled: boolean;
  tabId: string;
  panelId: string;
  depotId: string | null;
  setDepotId: (id: string | null) => void;
  depots: { id: string; name: string }[];
  depotsLoading: boolean;
  userId: string | null;
  userOptions: UserOption[];
  usersFailed: boolean;
  tabsDispatch: React.Dispatch<PosTabsAction>;
}

/** One invoice of SCR-031: its grid, customer, totals and save. Each tab has its own attempt id (BR-079). */
function InvoicePanel({
  config,
  tab,
  active,
  hotkeysEnabled,
  tabId,
  panelId,
  depotId,
  setDepotId,
  depots,
  depotsLoading,
  userId,
  userOptions,
  usersFailed,
  tabsDispatch,
}: InvoicePanelProps) {
  const { labels } = config;
  const text = resolveAmountLabels(labels);
  const client = useApiClient();
  const invoice = tab.invoice;
  const tabKey = tab.key;
  const dispatch = useCallback(
    (action: PosAction) => tabsDispatch({ type: "invoice", key: tabKey, action }),
    [tabsDispatch, tabKey],
  );
  const [stockRevision, setStockRevision] = useState(0);
  const [invoiceSeq, setInvoiceSeq] = useState(0);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<SummaryNotice | null>(null);
  const [panelErrors, setPanelErrors] = useState<PanelErrors>({});
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});
  const [priceErrors, setPriceErrors] = useState<Record<string, string>>({});
  const [discountDraftInvalid, setDiscountDraftInvalid] = useState(false);
  const storeId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const discountRef = useRef<HTMLInputElement>(null);
  const contractDateRef = useRef<HTMLInputElement>(null);
  const paidRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef(false);
  // The id of the current save attempt, kept until a 201/200 or until the content changes (BR-079, AC-021-78).
  const attemptRef = useRef<{ fingerprint: string; requestId: string } | null>(null);

  // The stock effect reads the lines as they are when the store changes, not as a dependency.
  const linesRef = useRef(invoice.lines);
  useEffect(() => {
    linesRef.current = invoice.lines;
  });

  // Store change (or retry, or a stock refusal): every line gets its Số tồn of the store (AC-021-86).
  useEffect(() => {
    const ids = linesRef.current.map((l) => l.productId);
    if (!depotId || ids.length === 0) return;
    let cancelled = false;
    dispatch({ type: "stockLoading" });
    getStockAvailability(client, depotId, ids)
      .then((items) => {
        if (!cancelled) dispatch({ type: "stockLoaded", items });
      })
      .catch(() => {
        if (!cancelled) dispatch({ type: "stockFailed" });
      });
    return () => {
      cancelled = true;
    };
  }, [client, depotId, stockRevision, dispatch]);

  // A tab that comes back to the front re-reads the Số tồn: the other tabs may have sold since (BR-089).
  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current) setStockRevision((n) => n + 1);
    wasActive.current = active;
  }, [active]);

  // The signed-in user is the default NV Bán hàng until the user picks another (AC-021-74).
  const view = useMemo(
    () => ({ ...invoice, salespersonUserId: invoice.salespersonUserId ?? userId }),
    [invoice, userId],
  );

  const calc = useMemo(
    () =>
      computeInvoice(
        invoice.lines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity, discount: l.discount ?? null })),
        invoice.invoiceDiscount,
      ),
    [invoice.lines, invoice.invoiceDiscount],
  );

  /** A user edit: it also clears the field errors of the last save. */
  const send = useCallback((action: PosAction) => {
    setPanelErrors({});
    setLineErrors({});
    setPriceErrors({});
    dispatch(action);
  }, [dispatch]);

  const pick = useCallback(
    (p: SalesProduct) => {
      setNotice((n) => (n?.kind === "success" ? null : n));
      send({ type: "addProduct", product: toPosProduct(p, config.priceField) });
    },
    [config.priceField, send],
  );

  // Lưu is off while a save runs, with no store, while any Số tồn is not known and with a line above it
  // (BR-083); an empty invoice stays pressable so that it can say why nothing is saved (AC-021-75).
  const stockUnknown = invoice.lines.some((l) => l.stock.status !== "known");
  const overStock = invoice.lines.some(isOverStock);
  let saveHint: string | null = null;
  if (!depotId) saveHint = text.noStore;
  else if (stockUnknown) saveHint = text.stockUnknown;
  else if (overStock) saveHint = labels.stockOver;
  const saveDisabled = pending || saveHint !== null || discountDraftInvalid;

  const save = async () => {
    if (pendingRef.current || saveDisabled || !depotId) return;
    setNotice(null);
    setLineErrors({});
    setPriceErrors({});
    // Typed customer data that is neither loaded nor saved: nothing is stored (AC-021-72).
    // The contract fields are invoice data and do not count here (AC-022-46).
    if (hasUnsavedCustomer(invoice.customer)) {
      setNotice({ kind: "error", message: CUSTOMER_UNSAVED });
      phoneRef.current?.focus();
      return;
    }
    // A half-typed or impossible date has an empty value: ask the input itself (AC-022-50).
    // The stored flag can be stale (typed, then deleted by keyboard: no change event), so it is not read here.
    const dateBad = contractDateRef.current?.validity.badInput ?? false;
    const errors = validateInvoice({ ...view, contractDateBad: dateBad }, calc, {
      paymentPolicy: config.paymentPolicy,
      contractFields: config.contractFields,
    });
    if (Object.keys(errors).length > 0) {
      setPanelErrors(panelTexts(errors, text.errors));
      setPriceErrors(Object.fromEntries((errors.missingPrice ?? []).map((id) => [id, text.errors.priceMissing])));
      if (errors.customerId) phoneRef.current?.focus();
      return;
    }
    setPanelErrors({});

    const body = buildCreateRequest(view, calc, depotId, config.channel, {
      paymentPolicy: config.paymentPolicy,
      contractFields: config.contractFields,
    });
    const fingerprint = JSON.stringify(body);
    if (attemptRef.current?.fingerprint !== fingerprint) {
      attemptRef.current = { fingerprint, requestId: newRequestId() };
    }
    const requestId = attemptRef.current.requestId;

    pendingRef.current = true;
    setPending(true);
    try {
      const saved = await createSalesInvoice(client, { requestId, ...body });
      attemptRef.current = null;
      dispatch({ type: "newInvoice" });
      setInvoiceSeq((n) => n + 1);
      setDiscountDraftInvalid(false);
      setNotice({ kind: "success", message: text.saved.replace("{number}", String(saved.number)) });
    } catch (err) {
      const failure = classifySaveError(err);
      // Every failure keeps the entered data (AC-021-77).
      if (failure.kind === "validation") {
        const mapped = mapFieldErrors(failure.fields, invoice.lines.map((l) => l.productId));
        setPanelErrors(mapped.panel);
        setLineErrors(mapped.lines);
        setNotice({ kind: "error", message: text.saveFailed });
      } else if (failure.kind === "stock") {
        dispatch({ type: "stockRefused", items: failure.items });
        setStockRevision((n) => n + 1);
        setNotice({ kind: "error", message: failure.detail || text.saveFailed, retry: "stock" });
      } else if (failure.kind === "mismatch") {
        setNotice({ kind: "error", message: failure.detail || text.errors.totalMismatch });
      } else if (failure.kind === "network") {
        setNotice({ kind: "error", message: text.networkFailed, retry: "save" });
      } else {
        setNotice({ kind: "error", message: text.saveFailed, retry: "save" });
      }
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  const fillPaid = () => send({ type: "setCustomerPaid", amount: calc.totalAmount });

  usePosHotkeys(
    {
      onSearch: () => searchRef.current?.focus(),
      onPhone: () => phoneRef.current?.focus(),
      onDiscount: () => discountRef.current?.focus(),
      onPaid: () => {
        fillPaid();
        paidRef.current?.focus();
        paidRef.current?.select();
      },
      onSave: () => void save(),
    },
    active && hotkeysEnabled,
  );

  const storeOptions = depots.map((d) => ({ value: d.id, label: d.name }));

  return (
    <>
      <div id={panelId} role="tabpanel" aria-labelledby={tabId} hidden={!active} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex w-56 min-w-0 flex-col gap-1">
            <label htmlFor={storeId} className="text-sm font-medium text-text-2">
              {labels.storeLabel}
            </label>
            <Select
              id={storeId}
              options={storeOptions}
              placeholder={labels.storePlaceholder}
              value={depotId ?? ""}
              disabled={depotsLoading}
              onChange={(v) => setDepotId((v as string) === "" ? null : (v as string))}
            />
          </div>
          <ProductSearchBox labels={labels} priceField={config.priceField} depotId={depotId} onPick={pick} inputRef={searchRef} key={depotId ?? "none"} />
        </div>

        {!depotId && <Alert variant="warning">{labels.storeGate}</Alert>}

        <LineItemGrid
          labels={labels}
          lines={invoice.lines}
          storeSelected={depotId !== null}
          calc={calc}
          lineErrors={lineErrors}
          priceErrors={priceErrors}
          onEditLine={(productId, patch) => send({ type: "editLine", productId, patch })}
          onToggleSelected={(productId, selected) => dispatch({ type: "toggleSelected", productId, selected })}
          onRemoveSelected={() => send({ type: "removeSelected" })}
          onRetryStock={() => setStockRevision((n) => n + 1)}
        />

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex flex-col gap-2">
            <div role="tablist" aria-label={labels.customerTab} className="flex gap-1 border-b border-line">
              <button
                type="button"
                role="tab"
                id={`${panelId}-customer-tab`}
                aria-selected="true"
                aria-controls={`${panelId}-customer-panel`}
                className={`${tabBase} ${tabOn}`}
              >
                {labels.customerTab}
              </button>
              {labels.disabledTabs.map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  aria-selected="false"
                  disabled
                  title={labels.unsupported}
                  className={`${tabBase} ${tabOff}`}
                >
                  {name}
                </button>
              ))}
            </div>
            <div id={`${panelId}-customer-panel`} role="tabpanel" aria-labelledby={`${panelId}-customer-tab`}>
              <CustomerQuickPanel
                hint={labels.customerTabHint}
                unsupported={labels.unsupported}
                customer={invoice.customer}
                customerType={config.customerType}
                customerFields={config.customerFields}
                customerError={panelErrors.customerId}
                contract={
                  config.contractFields
                    ? {
                        number: invoice.contractNumber,
                        date: invoice.contractDate,
                        maxDate: businessToday(),
                        dateRef: contractDateRef,
                        numberError: panelErrors.contractNumber,
                        dateError: panelErrors.contractDate,
                        onNumber: (value) => send({ type: "setContractNumber", value }),
                        onDate: (value, bad) => send({ type: "setContractDate", value, bad }),
                      }
                    : undefined
                }
                phoneRef={phoneRef}
                onField={(field, value) => {
                  setNotice((n) => (n?.message === CUSTOMER_UNSAVED ? null : n));
                  dispatch({ type: "setCustomerField", field, value });
                }}
                onLoaded={(customer) => {
                  setNotice((n) => (n?.message === CUSTOMER_UNSAVED ? null : n));
                  // "Chọn khách hàng khi còn công nợ" no longer applies once a customer is loaded (F-256).
                  setPanelErrors((e) => {
                    if (!e.customerId) return e;
                    const { customerId: _gone, ...rest } = e;
                    return rest;
                  });
                  dispatch({ type: "customerLoaded", customer });
                }}
                onClear={() => {
                  setNotice((n) => (n?.message === CUSTOMER_UNSAVED ? null : n));
                  dispatch({ type: "clearCustomer" });
                }}
              />
            </div>
          </div>

          <SummaryPanel
            labels={labels}
            invoice={view}
            calc={calc}
            users={userOptions}
            usersFailed={usersFailed}
            errors={panelErrors}
            pending={pending}
            saveDisabled={saveDisabled}
            saveHint={saveHint}
            notice={notice}
            resetKey={invoiceSeq}
            paymentPolicy={config.paymentPolicy}
            disabledExtras={config.disabledExtras}
            discountRef={discountRef}
            paidRef={paidRef}
            onDiscount={(discount) => send({ type: "setInvoiceDiscount", discount })}
            onDiscountDraftInvalid={setDiscountDraftInvalid}
            onMethod={(method) => send({ type: "setPaymentMethod", method })}
            onPaid={(amount) => send({ type: "setCustomerPaid", amount })}
            onFillPaid={fillPaid}
            onNote={(note) => send({ type: "setNote", note })}
            onSalesperson={(userId) => send({ type: "setSalesperson", userId })}
            onSave={() => void save()}
            onRetry={(kind) => (kind === "stock" ? setStockRevision((n) => n + 1) : void save())}
          />
        </div>
      </div>

    </>
  );
}

/** Client check codes as the texts shown under the fields. */
function panelTexts(errors: SaveErrors, t: ReturnType<typeof resolveAmountLabels>["errors"]): PanelErrors {
  const out: PanelErrors = {};
  if (errors.lines) out.lines = t[errors.lines];
  if (errors.salespersonUserId) out.salespersonUserId = t[errors.salespersonUserId];
  if (errors.note) out.note = t[errors.note];
  if (errors.customerPaid) out.customerPaid = t[errors.customerPaid];
  if (errors.invoiceDiscount) out.invoiceDiscount = t[errors.invoiceDiscount];
  if (errors.customerId) out.customerId = t[errors.customerId];
  if (errors.contractNumber) out.contractNumber = t[errors.contractNumber];
  if (errors.contractDate) out.contractDate = t[errors.contractDate];
  const amount = errors.amount ?? errors.lineDiscount;
  if (amount) out.amount = t[amount];
  return out;
}

/** 400 field errors by camelCase path (EP-058) to the panel fields and to the lines. */
function mapFieldErrors(fields: Record<string, string>, productIds: string[]) {
  const panel: PanelErrors = {};
  const lines: Record<string, string> = {};
  for (const [path, message] of Object.entries(fields)) {
    const line = /^lines\[(\d+)\]/.exec(path);
    if (line) {
      const id = productIds[Number(line[1])];
      if (id && !lines[id]) lines[id] = message;
    } else if (
      path === "customerPaid" ||
      path === "note" ||
      path === "salespersonUserId" ||
      path === "lines" ||
      path === "customerId" ||
      path === "contractNumber" ||
      path === "contractDate"
    ) {
      panel[path] ??= message;
    } else if (path.startsWith("invoiceDiscount")) {
      panel.invoiceDiscount ??= message;
    } else {
      panel.amount ??= message;
    }
  }
  return { panel, lines };
}
