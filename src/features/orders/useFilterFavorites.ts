"use client";

/**
 * useFilterFavorites: the signed-in user's marked filters, with the star changes (BR-148, ADR-036;
 * technical-design §26.5 "Drawer"; EP-064..EP-066, AC-023-44..53).
 *
 * - The list is read once when the hook mounts (the drawer is mounted only while open, so each opening
 *   reads the server's list again).
 * - A star changes at once and the call (PUT or DELETE) follows. If the call fails, that star alone goes
 *   back to where it was and a failure with a retry is kept for it; no other star is touched.
 * - A second press on a star whose own call is still running is ignored.
 * - The answer of a call is never used to replace the list. Each answer holds the server's whole list as
 *   it was when that call ran, so it would wipe out a change another star has made since and not yet
 *   confirmed. Each call changes its own field's state only.
 *
 * The state is a reducer, so changes made one after the other, or while others are still running, add
 * up and none is lost.
 */
import { useCallback, useReducer, useRef, useState } from "react";
import { useApiClient } from "@/lib/api/use-api-client";
import { useApiResource } from "@/lib/api/use-api-resource";
import { listFilterFavorites, markFilterFavorite, unmarkFilterFavorite } from "./orders-api";
import type { OrderFilterFavorites } from "./types";

interface FavoritesState {
  /** The marked keys in the order they were marked, as the screen shows them. */
  items: readonly string[];
  /** Where a key stood when it was unmarked, so a failed unmark puts it back in its place. */
  removedAt: Readonly<Record<string, number>>;
}

type Action =
  | { type: "loaded"; items: readonly string[] }
  | { type: "mark"; key: string }
  | { type: "unmark"; key: string }
  | { type: "undoMark"; key: string }
  | { type: "undoUnmark"; key: string };

function reduce(state: FavoritesState, action: Action): FavoritesState {
  switch (action.type) {
    case "loaded":
      return { items: action.items, removedAt: {} };
    case "mark":
      return state.items.includes(action.key) ? state : { ...state, items: [...state.items, action.key] };
    case "unmark": {
      const index = state.items.indexOf(action.key);
      if (index < 0) return state;
      return {
        items: state.items.filter((key) => key !== action.key),
        removedAt: { ...state.removedAt, [action.key]: index },
      };
    }
    case "undoMark":
      return { ...state, items: state.items.filter((key) => key !== action.key) };
    case "undoUnmark": {
      if (state.items.includes(action.key)) return state;
      const at = Math.min(state.removedAt[action.key] ?? state.items.length, state.items.length);
      return { ...state, items: [...state.items.slice(0, at), action.key, ...state.items.slice(at)] };
    }
  }
}

export type FavoriteChange = "mark" | "unmark";

/** A star change the server did not accept; the star is back where it was and the change can be retried. */
export interface FavoriteFailure {
  key: string;
  change: FavoriteChange;
}

export interface FilterFavorites {
  /** State of the first read. The stars can be pressed only on "success". */
  load: "loading" | "success" | "error";
  /** Reads the list again after a failed read. */
  retryLoad: () => void;
  /** The marked keys in the order of marking. */
  keys: readonly string[];
  isMarked: (key: string) => boolean;
  /** This star's own call is running. */
  isBusy: (key: string) => boolean;
  /** Marks an unmarked field or unmarks a marked one; ignored while this field's own call is running. */
  toggle: (key: string) => void;
  failures: readonly FavoriteFailure[];
  /** Runs a failed change again. */
  retry: (key: string) => void;
}

export function useFilterFavorites(): FilterFavorites {
  const client = useApiClient();
  const resource = useApiResource<OrderFilterFavorites>(listFilterFavorites, "order-filter-favorites");
  const [state, dispatch] = useReducer(reduce, { items: [], removedAt: {} });
  const [failures, setFailures] = useState<readonly FavoriteFailure[]>([]);
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
  // Read in the same tick as a press, before any re-render, so a double press is caught.
  const running = useRef(new Set<string>());

  // The list of a successful read becomes the state (previous-value pattern, not an effect).
  const [seen, setSeen] = useState<OrderFilterFavorites | null>(null);
  if (resource.data !== seen) {
    setSeen(resource.data);
    dispatch({ type: "loaded", items: resource.data?.items ?? [] });
  }

  const change = useCallback(
    (key: string, kind: FavoriteChange) => {
      if (running.current.has(key)) return;
      running.current.add(key);
      setBusy(new Set(running.current));
      setFailures((all) => all.filter((f) => f.key !== key));
      dispatch({ type: kind, key });
      const call = kind === "mark" ? markFilterFavorite : unmarkFilterFavorite;
      void call(client, key)
        .then(
          () => {
            // The answer is not used on purpose: see the header.
          },
          () => {
            dispatch({ type: kind === "mark" ? "undoMark" : "undoUnmark", key });
            setFailures((all) => [...all.filter((f) => f.key !== key), { key, change: kind }]);
          },
        )
        .finally(() => {
          running.current.delete(key);
          setBusy(new Set(running.current));
        });
    },
    [client],
  );

  const toggle = useCallback(
    (key: string) => change(key, state.items.includes(key) ? "unmark" : "mark"),
    [change, state.items],
  );

  const retry = useCallback(
    (key: string) => {
      const failed = failures.find((f) => f.key === key);
      if (failed) change(key, failed.change);
    },
    [change, failures],
  );

  return {
    load: resource.status,
    retryLoad: resource.retry,
    keys: state.items,
    isMarked: (key) => state.items.includes(key),
    isBusy: (key) => busy.has(key),
    toggle,
    failures,
    retry,
  };
}
