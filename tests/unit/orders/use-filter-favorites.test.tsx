/**
 * useFilterFavorites (BR-148, ADR-036, EP-064..EP-066, AC-023-44..53): the list is read once; a star
 * changes at once; a failure puts back that star alone and keeps a retry; a second press on a star whose
 * own call is running is ignored; answers that arrive late or out of order never wipe out another star's
 * change.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, renderWithProviders, screen, waitFor } from "../test-utils/render";
import { useFilterFavorites } from "@/features/orders/useFilterFavorites";
import { INITIAL_FAVORITES, json, problem, stubApi, type ApiStub, type FavoriteWrite } from "./order-test-support";

let api: ApiStub;

beforeEach(() => {
  api = stubApi();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Two fields that are not marked at the start, and two that are. */
const NOTE = "note";
const TAG = "customerTag";
const KEYS = ["status", "label", NOTE, TAG] as const;

function Harness() {
  const favorites = useFilterFavorites();
  return (
    <div>
      <span data-testid="load">{favorites.load}</span>
      <span data-testid="keys">{favorites.keys.join(",")}</span>
      <span data-testid="failures">{favorites.failures.map((f) => `${f.change}:${f.key}`).join(",")}</span>
      <span data-testid="busy">{KEYS.filter((k) => favorites.isBusy(k)).join(",")}</span>
      <span data-testid="marked">{KEYS.filter((k) => favorites.isMarked(k)).join(",")}</span>
      {KEYS.map((k) => (
        <button key={`t-${k}`} type="button" onClick={() => favorites.toggle(k)}>
          toggle {k}
        </button>
      ))}
      {KEYS.map((k) => (
        <button key={`r-${k}`} type="button" onClick={() => favorites.retry(k)}>
          retry {k}
        </button>
      ))}
      <button type="button" onClick={favorites.retryLoad}>
        retry load
      </button>
    </div>
  );
}

const text = (id: string) => screen.getByTestId(id).textContent;
const toggle = (key: string) => fireEvent.click(screen.getByRole("button", { name: `toggle ${key}` }));
const retry = (key: string) => fireEvent.click(screen.getByRole("button", { name: `retry ${key}` }));
const INITIAL = INITIAL_FAVORITES.join(",");

async function renderLoaded() {
  renderWithProviders(<Harness />);
  await waitFor(() => expect(text("load")).toBe("success"));
}

/** A call the test answers by hand, so it can pick the order of the answers. */
function pending() {
  const calls = new Map<string, (r: Response) => void>();
  api.favoriteWrite = ({ key }: FavoriteWrite) =>
    new Promise<Response>((resolve) => {
      calls.set(key, resolve);
    });
  return {
    answer: (key: string, items: readonly string[]) => calls.get(key)!(json({ items })),
    fail: (key: string) => calls.get(key)!(problem(500)),
    started: (key: string) => calls.has(key),
  };
}

describe("reading the list (EP-064)", () => {
  it("shows loading, then the server's list in its order, after one read", async () => {
    renderWithProviders(<Harness />);
    expect(text("load")).toBe("loading");
    await waitFor(() => expect(text("load")).toBe("success"));
    expect(text("keys")).toBe(INITIAL);
    expect(api.favoriteReads()).toHaveLength(1);
    expect(api.favoriteWrites()).toEqual([]);
  });

  it("reports an error and an empty list when the read fails, and reads again on retry", async () => {
    api.favorites = () => problem(500);
    renderWithProviders(<Harness />);
    await waitFor(() => expect(text("load")).toBe("error"));
    expect(text("keys")).toBe("");

    api.favorites = () => json({ items: ["status", NOTE] });
    fireEvent.click(screen.getByRole("button", { name: "retry load" }));
    await waitFor(() => expect(text("load")).toBe("success"));
    expect(text("keys")).toBe(`status,${NOTE}`);
    expect(api.favoriteReads()).toHaveLength(2);
  });

  it("shows an empty list as empty, not as an error", async () => {
    api.serverFavorites = [];
    await renderLoaded();
    expect(text("keys")).toBe("");
    expect(text("marked")).toBe("");
  });
});

describe("marking and unmarking", () => {
  it("marks at once, before the server answers, with one PUT for that field", async () => {
    const server = pending();
    await renderLoaded();
    toggle(NOTE);
    expect(text("keys")).toBe(`${INITIAL},${NOTE}`);
    expect(text("busy")).toBe(NOTE);
    await waitFor(() => expect(server.started(NOTE)).toBe(true));
    expect(api.favoriteWrites()).toEqual([{ method: "PUT", key: NOTE }]);

    server.answer(NOTE, [...INITIAL_FAVORITES, NOTE]);
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe(`${INITIAL},${NOTE}`);
    expect(text("failures")).toBe("");
  });

  it("unmarks at once, with one DELETE for that field", async () => {
    const server = pending();
    await renderLoaded();
    toggle("label");
    expect(text("keys")).toBe("status,salesChannel,orderSource");
    expect(text("marked")).toBe("status");
    await waitFor(() => expect(server.started("label")).toBe(true));
    expect(api.favoriteWrites()).toEqual([{ method: "DELETE", key: "label" }]);

    server.answer("label", ["status", "salesChannel", "orderSource"]);
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe("status,salesChannel,orderSource");
  });

  it("marks, then unmarks, the same field once its first call has ended", async () => {
    await renderLoaded();
    toggle(NOTE);
    await waitFor(() => expect(text("busy")).toBe(""));
    toggle(NOTE);
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe(INITIAL);
    expect(api.favoriteWrites()).toEqual([
      { method: "PUT", key: NOTE },
      { method: "DELETE", key: NOTE },
    ]);
  });

  it("keeps the marked fields in the order they were marked", async () => {
    await renderLoaded();
    toggle(TAG);
    await waitFor(() => expect(text("busy")).toBe(""));
    toggle(NOTE);
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe(`${INITIAL},${TAG},${NOTE}`);
  });
});

describe("a call that fails (AC-023-53)", () => {
  it("puts a failed mark back and keeps a failure with its retry", async () => {
    await renderLoaded();
    api.favoriteWrite = () => problem(500);
    toggle(NOTE);
    await waitFor(() => expect(text("failures")).toBe(`mark:${NOTE}`));
    expect(text("keys")).toBe(INITIAL);
    expect(text("busy")).toBe("");
  });

  it("puts a failed unmark back in its place, not at the end", async () => {
    await renderLoaded();
    api.favoriteWrite = () => problem(500);
    toggle("label");
    await waitFor(() => expect(text("failures")).toBe("unmark:label"));
    expect(text("keys")).toBe(INITIAL);
  });

  it("treats a refused change (422) as a failure too", async () => {
    await renderLoaded();
    api.favoriteWrite = () =>
      json({ type: "", title: "Not available", status: 422, traceId: "t", code: "filterNotAvailable" }, 422);
    toggle(NOTE);
    await waitFor(() => expect(text("failures")).toBe(`mark:${NOTE}`));
    expect(text("keys")).toBe(INITIAL);
  });

  it("runs the same change again on retry, and clears the failure when it works", async () => {
    await renderLoaded();
    api.favoriteWrite = () => problem(500);
    toggle(NOTE);
    await waitFor(() => expect(text("failures")).toBe(`mark:${NOTE}`));

    api.favoriteWrite = (write) => {
      api.serverFavorites.push(write.key);
      return json({ items: [...api.serverFavorites] });
    };
    retry(NOTE);
    expect(text("failures")).toBe("");
    expect(text("keys")).toBe(`${INITIAL},${NOTE}`);
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe(`${INITIAL},${NOTE}`);
    expect(api.favoriteWrites()).toEqual([
      { method: "PUT", key: NOTE },
      { method: "PUT", key: NOTE },
    ]);
  });

  it("retries an unmark as an unmark", async () => {
    await renderLoaded();
    api.favoriteWrite = () => problem(500);
    toggle("label");
    await waitFor(() => expect(text("failures")).toBe("unmark:label"));
    api.favoriteWrite = () => json({ items: [] });
    retry("label");
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe("status,salesChannel,orderSource");
    expect(api.favoriteWrites().at(-1)).toEqual({ method: "DELETE", key: "label" });
  });

  it("does nothing on retry for a field that has no failure", async () => {
    await renderLoaded();
    retry(NOTE);
    expect(api.favoriteWrites()).toEqual([]);
    expect(text("keys")).toBe(INITIAL);
  });

  it("clears a field's failure when the user presses its star again", async () => {
    await renderLoaded();
    api.favoriteWrite = () => problem(500);
    toggle(NOTE);
    await waitFor(() => expect(text("failures")).toBe(`mark:${NOTE}`));
    toggle(NOTE);
    expect(text("failures")).toBe("");
    await waitFor(() => expect(text("failures")).toBe(`mark:${NOTE}`));
  });

  it("restores only the star that failed while another star is still waiting for its answer", async () => {
    const server = pending();
    await renderLoaded();
    toggle(NOTE);
    toggle(TAG);
    await waitFor(() => expect(server.started(NOTE) && server.started(TAG)).toBe(true));
    expect(text("keys")).toBe(`${INITIAL},${NOTE},${TAG}`);

    server.fail(TAG);
    await waitFor(() => expect(text("failures")).toBe(`mark:${TAG}`));
    expect(text("keys")).toBe(`${INITIAL},${NOTE}`);
    expect(text("busy")).toBe(NOTE);

    server.answer(NOTE, [...INITIAL_FAVORITES, NOTE]);
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe(`${INITIAL},${NOTE}`);
    expect(text("failures")).toBe(`mark:${TAG}`);
  });
});

describe("two presses close together (AC-023-51)", () => {
  it("loses neither change when the answers arrive in the order of the presses", async () => {
    const server = pending();
    await renderLoaded();
    toggle(NOTE);
    toggle(TAG);
    await waitFor(() => expect(server.started(NOTE) && server.started(TAG)).toBe(true));

    server.answer(NOTE, [...INITIAL_FAVORITES, NOTE]);
    server.answer(TAG, [...INITIAL_FAVORITES, NOTE, TAG]);
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe(`${INITIAL},${NOTE},${TAG}`);
  });

  it("loses neither change when a late answer carries a list from before the other change", async () => {
    const server = pending();
    await renderLoaded();
    toggle(NOTE);
    toggle(TAG);
    await waitFor(() => expect(server.started(NOTE) && server.started(TAG)).toBe(true));

    // The second call answers first with a list that has both; the first answers late with the list as
    // it was when it ran, which has only its own field. Using that list would drop TAG.
    server.answer(TAG, [...INITIAL_FAVORITES, NOTE, TAG]);
    await waitFor(() => expect(text("busy")).toBe(NOTE));
    server.answer(NOTE, [...INITIAL_FAVORITES, NOTE]);
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe(`${INITIAL},${NOTE},${TAG}`);
  });

  it("keeps an unmark when a late answer still lists the field", async () => {
    const server = pending();
    await renderLoaded();
    toggle(NOTE);
    toggle("label");
    await waitFor(() => expect(server.started(NOTE) && server.started("label")).toBe(true));

    server.answer("label", ["status", "salesChannel", "orderSource", NOTE]);
    await waitFor(() => expect(text("busy")).toBe(NOTE));
    server.answer(NOTE, [...INITIAL_FAVORITES, NOTE]);
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe(`status,salesChannel,orderSource,${NOTE}`);
  });

  it("ignores a second press on a field whose own call is still running", async () => {
    const server = pending();
    await renderLoaded();
    toggle(NOTE);
    toggle(NOTE);
    toggle(NOTE);
    await waitFor(() => expect(server.started(NOTE)).toBe(true));
    expect(api.favoriteWrites()).toEqual([{ method: "PUT", key: NOTE }]);
    expect(text("keys")).toBe(`${INITIAL},${NOTE}`);

    server.answer(NOTE, [...INITIAL_FAVORITES, NOTE]);
    await waitFor(() => expect(text("busy")).toBe(""));
    expect(text("keys")).toBe(`${INITIAL},${NOTE}`);
    expect(api.favoriteWrites()).toHaveLength(1);
  });

  it("accepts a press on the field again once its call has ended", async () => {
    const server = pending();
    await renderLoaded();
    toggle(NOTE);
    await waitFor(() => expect(server.started(NOTE)).toBe(true));
    server.answer(NOTE, [...INITIAL_FAVORITES, NOTE]);
    await waitFor(() => expect(text("busy")).toBe(""));

    toggle(NOTE);
    expect(text("keys")).toBe(INITIAL);
    await waitFor(() => expect(api.favoriteWrites()).toHaveLength(2));
    expect(api.favoriteWrites()[1]).toEqual({ method: "DELETE", key: NOTE });
  });

  it("lets two different fields run their calls at the same time", async () => {
    const server = pending();
    await renderLoaded();
    toggle(NOTE);
    toggle(TAG);
    expect(text("busy")).toBe(`${NOTE},${TAG}`);
    await waitFor(() => expect(server.started(NOTE) && server.started(TAG)).toBe(true));
    expect(api.favoriteWrites()).toEqual([
      { method: "PUT", key: NOTE },
      { method: "PUT", key: TAG },
    ]);
    server.answer(TAG, []);
    server.answer(NOTE, []);
    await waitFor(() => expect(text("busy")).toBe(""));
  });
});
