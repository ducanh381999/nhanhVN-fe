/**
 * OrderFilterDrawer SCR-035: the stars and the tab "Bộ lọc hay dùng" (REQ-023 BR-148, ADR-036; EP-064..EP-066).
 * AC-023-44..53. A star changes at once, a failure puts back that star alone with a retry, two quick presses
 * lose nothing, and the first tab keeps working when the favorites cannot be read.
 */
import { describe, it, expect } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, waitFor, within } from "@testing-library/react";
import { INITIAL_FAVORITES, json, problem } from "./order-test-support";
import {
  COLUMN_KEYS,
  allStars,
  api,
  apply,
  choose,
  closed,
  expectSent,
  field,
  fillIn,
  heldWrites,
  installDrawerSuite,
  openDrawer,
  pressedLabels,
  setup,
  shownKeys,
  showTab,
  star,
  tab,
  clearAll,
} from "./order-drawer-support";

installDrawerSuite();

/** The server's starting list as the labels of the pressed stars on the second tab (the order of marking). */
const INITIAL_LABELS = ["Trạng thái", "Nhãn", "Kênh bán", "Nguồn đơn hàng"];
/** The same four on the first tab, in the order of the columns. */
const INITIAL_ON_FIRST_TAB = ["Trạng thái", "Kênh bán", "Nhãn", "Nguồn đơn hàng"];

describe("the stars on Tất cả bộ lọc (AC-023-44)", () => {
  it("shows a filled star beside Trạng thái, Kênh bán, Nhãn and Nguồn đơn hàng and beside no other field", async () => {
    const dialog = await setup();
    expect(pressedLabels(dialog)).toEqual(INITIAL_ON_FIRST_TAB);
    expect(allStars(dialog).filter((s) => s.getAttribute("aria-pressed") === "false")).toHaveLength(45);
    expect(api.favoriteReads()).toHaveLength(1);
  });

  it("draws every star as a button with its own name, and the filled one differently from the empty one", async () => {
    const dialog = await setup();
    expect(allStars(dialog)).toHaveLength(49);
    expect(star(dialog, "Trạng thái").querySelector("svg")).toHaveClass("fill-current");
    expect(star(dialog, "Ghi chú").querySelector("svg")).not.toHaveClass("fill-current");
  });
});

describe("Bộ lọc hay dùng (AC-023-45, AC-023-46, AC-023-49, AC-023-50)", () => {
  it("lists the starred fields in the order of the server, with Lọc and Xóa bộ lọc below (AC-023-45)", async () => {
    const dialog = await setup();
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(shownKeys(dialog)).toEqual(["status", "label", "salesChannel", "orderSource"]);
    expect(pressedLabels(dialog)).toEqual(INITIAL_LABELS);
    expect(field(dialog, "Nhãn")).toBeDisabled();
    expect(field(dialog, "Nguồn đơn hàng")).toBeDisabled();
    expect(within(dialog).getAllByText("Chưa hỗ trợ")).toHaveLength(2);
    expect(within(dialog).getByRole("button", { name: "Lọc" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Xóa bộ lọc" })).toBeInTheDocument();
  });

  it("fills a star at once, saves it with one PUT, and puts the field at the end of the tab (AC-023-46)", async () => {
    const held = heldWrites();
    const dialog = await setup();
    await userEvent.click(star(dialog, "Danh mục"));
    expect(star(dialog, "Danh mục")).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(api.favoriteWrites()).toEqual([{ method: "PUT", key: "category" }]));
    held.get("category")!(json({ items: [...INITIAL_FAVORITES, "category"] }));
    await waitFor(() => expect(star(dialog, "Danh mục")).not.toHaveAttribute("aria-busy"));
    expect(star(dialog, "Danh mục")).toHaveAttribute("aria-pressed", "true");
    // The layout of the first tab does not change.
    expect(shownKeys(dialog)).toEqual(COLUMN_KEYS.flat());
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(shownKeys(dialog)).toEqual(["status", "label", "salesChannel", "orderSource", "category"]);
  });

  it("empties a star at once, saves it with one DELETE, and takes the field off the tab (AC-023-46)", async () => {
    const dialog = await setup();
    await userEvent.click(star(dialog, "Kênh bán"));
    expect(star(dialog, "Kênh bán")).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(api.favoriteWrites()).toEqual([{ method: "DELETE", key: "salesChannel" }]));
    await waitFor(() => expect(star(dialog, "Kênh bán")).not.toHaveAttribute("aria-busy"));
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(shownKeys(dialog)).toEqual(["status", "label", "orderSource"]);
    expect(api.serverFavorites).toEqual(["status", "label", "orderSource"]);
  });

  it("shows one value on both tabs, whichever tab it was typed on (AC-023-49)", async () => {
    const dialog = await setup();
    await choose(dialog, "Trạng thái", "Thành công");
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(field(dialog, "Trạng thái")).toHaveValue("60");
    await choose(dialog, "Trạng thái", "Hết hàng");
    await showTab(dialog, "Tất cả bộ lọc");
    expect(field(dialog, "Trạng thái")).toHaveValue("68");
  });

  it("says that no filter is marked, with Lọc and Xóa bộ lọc still there, once every star is empty (AC-023-50)", async () => {
    api.serverFavorites = [];
    const dialog = await setup();
    expect(pressedLabels(dialog)).toEqual([]);
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(within(dialog).getByText(/Chưa có bộ lọc nào được đánh dấu/)).toBeInTheDocument();
    expect(shownKeys(dialog)).toEqual([]);
    expect(within(dialog).getByRole("button", { name: "Lọc" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Xóa bộ lọc" })).toBeInTheDocument();
  });

  it("shows the same message when the last star is emptied on this tab, and moves the focus to the tab", async () => {
    api.serverFavorites = ["note"];
    const dialog = await setup();
    await showTab(dialog, "Bộ lọc hay dùng");
    await userEvent.click(star(dialog, "Ghi chú"));
    expect(within(dialog).getByText(/Chưa có bộ lọc nào được đánh dấu/)).toBeInTheDocument();
    expect(tab(dialog, "Bộ lọc hay dùng")).toHaveFocus();
    await waitFor(() => expect(api.favoriteWrites()).toEqual([{ method: "DELETE", key: "note" }]));
  });

  it("reads the list again each time the drawer opens, and shows a star changed before", async () => {
    let dialog = await setup();
    await userEvent.click(star(dialog, "Ghi chú"));
    await waitFor(() => expect(api.serverFavorites).toContain("note"));
    await userEvent.keyboard("{Escape}");
    await closed();
    dialog = await openDrawer();
    expect(api.favoriteReads()).toHaveLength(2);
    expect(pressedLabels(dialog)).toEqual(["Trạng thái", "Kênh bán", "Nhãn", "Nguồn đơn hàng", "Ghi chú"]);
  });

  it("keeps the stars when Lọc and Xóa bộ lọc are pressed", async () => {
    const dialog = await setup();
    await userEvent.click(star(dialog, "Ghi chú"));
    await waitFor(() => expect(api.favoriteWrites()).toHaveLength(1));
    await clearAll(dialog);
    await waitFor(() => expect(api.listCalls()).toHaveLength(2));
    expect(pressedLabels(dialog)).toContain("Ghi chú");
    await apply(dialog);
    await closed();
    expect(api.favoriteWrites()).toHaveLength(1);
  });
});

describe("a disabled field (AC-023-48)", () => {
  it("does nothing when the star of a disabled, unstarred field is pressed, by mouse or by keyboard", async () => {
    const dialog = await setup();
    const fanpage = star(dialog, "Fanpage");
    expect(fanpage).toHaveAttribute("aria-disabled", "true");
    expect(fanpage).toHaveAttribute("title", "Chưa hỗ trợ");
    await userEvent.click(fanpage);
    fanpage.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(fanpage).toHaveAttribute("aria-pressed", "false");
    expect(api.favoriteWrites()).toEqual([]);
  });

  it("lets a starred disabled field be unstarred, and then it cannot be starred again", async () => {
    const dialog = await setup();
    const tag = star(dialog, "Nhãn");
    expect(tag).not.toHaveAttribute("aria-disabled");
    await userEvent.click(tag);
    expect(tag).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(api.favoriteWrites()).toEqual([{ method: "DELETE", key: "label" }]));
    await waitFor(() => expect(tag).not.toHaveAttribute("aria-busy"));
    expect(tag).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(tag);
    expect(api.favoriteWrites()).toHaveLength(1);
  });
});

describe("by keyboard (AC-023-52)", () => {
  it("is a button named by the field that says whether it is pressed, and toggles with Enter and Space", async () => {
    const dialog = await setup();
    const note = star(dialog, "Ghi chú");
    expect(note.tagName).toBe("BUTTON");
    expect(note).toHaveAttribute("aria-pressed", "false");
    note.focus();
    await userEvent.keyboard("{Enter}");
    expect(note).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(note).not.toHaveAttribute("aria-busy"));
    await userEvent.keyboard(" ");
    expect(note).toHaveAttribute("aria-pressed", "false");
    await waitFor(() =>
      expect(api.favoriteWrites()).toEqual([
        { method: "PUT", key: "note" },
        { method: "DELETE", key: "note" },
      ]),
    );
  });

  it("is reached by Tab from the field before it", async () => {
    const dialog = await setup();
    field(dialog, "Khách hàng").focus();
    await userEvent.tab();
    // Row order: the star, then the control. After Khách hàng comes the star of Mã vận đơn.
    expect(document.activeElement).toBe(star(dialog, "Mã vận đơn"));
  });
});

describe("when a change fails (AC-023-53)", () => {
  it("puts the star back, shows a message with a retry and leaves the other stars alone", async () => {
    const dialog = await setup();
    const working = api.favoriteWrite;
    api.favoriteWrite = () => problem(500);
    await userEvent.click(star(dialog, "Ghi chú"));
    expect(await within(dialog).findByText("Không đánh dấu được bộ lọc hay dùng: Ghi chú.")).toBeInTheDocument();
    expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-pressed", "false");
    expect(pressedLabels(dialog)).toEqual(INITIAL_ON_FIRST_TAB);

    api.favoriteWrite = working;
    await userEvent.click(within(dialog).getByRole("button", { name: "Thử lại: Ghi chú" }));
    await waitFor(() => expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-pressed", "true"));
    await waitFor(() => expect(within(dialog).queryByText(/Không đánh dấu được/)).toBeNull());
    expect(api.serverFavorites).toContain("note");
  });

  it("puts a failed unmark back in its place and offers the retry of an unmark", async () => {
    const dialog = await setup();
    api.favoriteWrite = () => problem(500);
    await userEvent.click(star(dialog, "Kênh bán"));
    expect(await within(dialog).findByText("Không bỏ đánh dấu được bộ lọc hay dùng: Kênh bán.")).toBeInTheDocument();
    expect(star(dialog, "Kênh bán")).toHaveAttribute("aria-pressed", "true");
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(shownKeys(dialog)).toEqual(["status", "label", "salesChannel", "orderSource"]);
    expect(within(dialog).getByRole("button", { name: "Thử lại: Kênh bán" })).toBeInTheDocument();
  });

  it("treats a refusal of the server (422 filterNotAvailable) as a failure", async () => {
    const dialog = await setup();
    api.favoriteWrite = () => json({ type: "", title: "filterNotAvailable", status: 422, traceId: "t" }, 422);
    await userEvent.click(star(dialog, "Ghi chú"));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Không đánh dấu được bộ lọc hay dùng: Ghi chú.");
    expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-pressed", "false");
  });

  it("restores only the star that failed while another change is still on its way", async () => {
    const held = heldWrites();
    const dialog = await setup();
    fireEvent.click(star(dialog, "Ghi chú"));
    fireEvent.click(star(dialog, "Nhãn khách hàng"));
    await waitFor(() => expect(api.favoriteWrites()).toHaveLength(2));
    held.get("customerTag")!(problem(500));
    expect(await within(dialog).findByText("Không đánh dấu được bộ lọc hay dùng: Nhãn khách hàng.")).toBeInTheDocument();
    expect(star(dialog, "Nhãn khách hàng")).toHaveAttribute("aria-pressed", "false");
    expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-pressed", "true");
    held.get("note")!(json({ items: [...INITIAL_FAVORITES, "note"] }));
    await waitFor(() => expect(star(dialog, "Ghi chú")).not.toHaveAttribute("aria-busy"));
    expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-pressed", "true");
  });
});

describe("two presses close together (BR-148)", () => {
  it("loses neither change when the answers arrive out of order and the late one lists only its own change", async () => {
    const held = heldWrites();
    const dialog = await setup();
    fireEvent.click(star(dialog, "Ghi chú"));
    fireEvent.click(star(dialog, "Nhãn khách hàng"));
    await waitFor(() => expect(api.favoriteWrites()).toHaveLength(2));
    held.get("customerTag")!(json({ items: [...INITIAL_FAVORITES, "note", "customerTag"] }));
    await waitFor(() => expect(star(dialog, "Nhãn khách hàng")).not.toHaveAttribute("aria-busy"));
    held.get("note")!(json({ items: [...INITIAL_FAVORITES, "note"] }));
    await waitFor(() => expect(star(dialog, "Ghi chú")).not.toHaveAttribute("aria-busy"));
    // The column order of the first tab: Trạng thái, Kênh bán, Nhãn, Nhãn khách hàng, Nguồn đơn hàng, Ghi chú.
    expect(pressedLabels(dialog)).toEqual(["Trạng thái", "Kênh bán", "Nhãn", "Nhãn khách hàng", "Nguồn đơn hàng", "Ghi chú"]);
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(shownKeys(dialog)).toEqual(["status", "label", "salesChannel", "orderSource", "note", "customerTag"]);
  });

  it("sends one call, not two, when the same star is pressed twice before its call ends", async () => {
    const held = heldWrites();
    const dialog = await setup();
    fireEvent.click(star(dialog, "Ghi chú"));
    fireEvent.click(star(dialog, "Ghi chú"));
    await waitFor(() => expect(api.favoriteWrites()).toHaveLength(1));
    expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-pressed", "true");
    expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-busy", "true");
    held.get("note")!(json({ items: [...INITIAL_FAVORITES, "note"] }));
    await waitFor(() => expect(star(dialog, "Ghi chú")).not.toHaveAttribute("aria-busy"));
    expect(api.favoriteWrites()).toHaveLength(1);
    expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-pressed", "true");
  });
});

describe("when the list cannot be read yet", () => {
  it("disables every star while it loads, says so on Bộ lọc hay dùng, and enables them when it arrives", async () => {
    let release!: (r: Response) => void;
    api.favorites = () => new Promise<Response>((resolve) => (release = resolve));
    const dialog = await setup({ stars: false });
    for (const s of allStars(dialog)) expect(s).toBeDisabled();
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(within(dialog).getByRole("status")).toHaveTextContent("Đang tải bộ lọc hay dùng…");
    release(json({ items: ["note"] }));
    await waitFor(() => expect(shownKeys(dialog)).toEqual(["note"]));
    expect(star(dialog, "Ghi chú")).toBeEnabled();
  });

  it("keeps the first tab working when the read fails, disables the stars, and offers a reload on the second tab", async () => {
    api.favorites = () => problem(500);
    const dialog = await setup({ stars: false });
    await waitFor(() => expect(api.favoriteReads()).toHaveLength(1));
    fillIn(dialog, "Ghi chú", "abc");
    for (const s of allStars(dialog)) expect(s).toBeDisabled();
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Không tải được danh sách bộ lọc hay dùng.");

    api.favorites = () => json({ items: ["note"] });
    await userEvent.click(within(dialog).getByRole("button", { name: "Tải lại bộ lọc hay dùng" }));
    await waitFor(() => expect(shownKeys(dialog)).toEqual(["note"]));
    expect(field(dialog, "Ghi chú")).toHaveValue("abc");
    expect(star(dialog, "Ghi chú")).toBeEnabled();
    await apply(dialog);
    await expectSent({ note: "abc" });
  });
});
