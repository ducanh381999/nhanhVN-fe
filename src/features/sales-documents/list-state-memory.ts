/**
 * List state kept while the create screen is open (ADR-033 D-4, AC-022-35).
 * Memory only: nothing goes to the URL, local storage or session storage, because the filter
 * "Khách hàng" can hold a name or a phone number. A reload loses it (Q-338-4).
 */
import type { SalesInvoiceFilterState } from "./filter-state";

export interface KeptListState {
  /** The user who left the list; an entry of another user is ignored. */
  userId: string;
  tabKey: string;
  filters: SalesInvoiceFilterState;
  page: number;
}

const kept = new Map<string, KeptListState>();

/** Remember the state of one list (keyed by the channel of its setting). */
export function keepListState(channel: string, state: KeptListState): void {
  kept.set(channel, { ...state, filters: { ...state.filters } });
}

/**
 * The kept state of this user, or null. Pure, so a render may call it twice; the list calls
 * `dropKeptListState` once after it mounted, which makes the read single-use.
 */
export function peekKeptListState(channel: string, userId: string | null): KeptListState | null {
  const entry = kept.get(channel);
  if (!entry || userId === null || entry.userId !== userId) return null;
  return entry;
}

export function dropKeptListState(channel: string): void {
  kept.delete(channel);
}
