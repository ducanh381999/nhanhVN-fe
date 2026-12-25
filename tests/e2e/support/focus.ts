import { expect, type Page } from "@playwright/test";

/** What a stop shows of itself: the three properties a focus indicator is drawn with. */
type Look = { outline: string; boxShadow: string; borderColor: string };
/**
 * One element and the look it had at each Tab that landed on it. An element has more than one
 * entry when it holds several Tab stops: a native date input has four (month, day, year and the
 * calendar icon), and on the last one `:focus` no longer matches while `:focus-within` still does.
 */
type Stop = { el: Element; label: string; looks: Look[] };

/**
 * Runs in the page, so it uses nothing from this module. Called once after each Tab press.
 *
 * It records the look of the element that now has focus, and judges the element that just lost
 * it by comparing every recorded look with the blurred one. A Tab that stays on the same element
 * records one more look and judges nothing yet. The earlier element is blurred by the Tab itself,
 * so the page sees no extra blur or focus event. With `release` it judges the last stop instead:
 * it takes focus off the element for one read and gives it back.
 *
 * Returns the label of an element at least one of whose stops looked the same as the blurred
 * element, else null.
 */
function probeFocus(release: boolean): string | null {
  const memory = window as unknown as { __focusStop?: Stop };

  // A CSS transition (for example `transition-colors` on a border) would still show the other
  // state at the moment of the read, so every transition on the element is finished first.
  const settle = (el: Element) => {
    for (const animation of el.getAnimations()) {
      if (animation instanceof CSSTransition) animation.finish();
    }
  };

  // An outline or border that is not drawn (style none or width 0) reads "none", so a change of
  // its colour alone does not count.
  const look = (el: Element): Look => {
    settle(el);
    const s = getComputedStyle(el);
    const outline =
      s.outlineStyle === "none" || parseFloat(s.outlineWidth) === 0
        ? "none"
        : `${s.outlineColor} ${s.outlineStyle} ${s.outlineWidth}`;
    const borderColor = ["top", "right", "bottom", "left"]
      .map((side) =>
        s.getPropertyValue(`border-${side}-style`) === "none" ||
        parseFloat(s.getPropertyValue(`border-${side}-width`)) === 0
          ? "none"
          : s.getPropertyValue(`border-${side}-color`),
      )
      .join(" ");
    return { outline, boxShadow: s.boxShadow, borderColor };
  };

  const labelOf = (el: Element) =>
    `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${(
      el.getAttribute("aria-label") ??
      el.textContent ??
      ""
    )
      .trim()
      .slice(0, 40)}"`;

  const judge = (stop: Stop): string | null => {
    // The element left the page when focus moved (a menu closed, a row re-rendered): there is no
    // blurred look to compare, so only the focused ones can be judged, as a drawn outline or
    // shadow.
    if (!stop.el.isConnected) {
      const drawn = stop.looks.every((focused) => focused.outline !== "none" || focused.boxShadow !== "none");
      return drawn ? null : stop.label;
    }
    // Every stop of the element must show a ring, not only the first one: one recorded look
    // equal to the blurred look is enough to report the element.
    const blurred = look(stop.el);
    const same = (a: Look, b: Look) =>
      a.outline === b.outline && a.boxShadow === b.boxShadow && a.borderColor === b.borderColor;
    return stop.looks.some((focused) => same(focused, blurred)) ? stop.label : null;
  };

  const previous = memory.__focusStop;
  const active = document.activeElement;
  const current = active && active !== document.body ? active : null;

  if (release) {
    delete memory.__focusStop;
    if (!previous) return null;
    if (current !== previous.el) return judge(previous);
    const held = current as HTMLElement;
    // `blur()` alone is not enough. On the calendar-icon stop of a native date input it leaves
    // `document.activeElement` on the input and `:focus-within` true (seen in Chromium, T-293), so
    // the "blurred" read below would still be the focused look and a correct ring would be
    // reported as missing. Only then, focus goes to a temporary sibling, which is a real blur.
    // It is a sibling and not a child of `document.body`, because an open Dialog or Drawer pulls
    // focus back when it moves to an element outside its container.
    held.blur();
    let sentinel: HTMLElement | null = null;
    if (document.activeElement === held) {
      sentinel = document.createElement("span");
      sentinel.tabIndex = -1;
      sentinel.style.position = "fixed"; // out of flow: no layout shift
      held.after(sentinel);
      sentinel.focus({ preventScroll: true });
    }
    const verdict = judge(previous);
    held.focus({ preventScroll: true }); // before remove(), so focus never falls to body
    sentinel?.remove();
    return verdict;
  }

  // Focus is still on the same element: a trap with one stop, or an element with several stops
  // (a native date input). It has not been blurred yet, so record this stop's look and judge
  // nothing yet.
  if (previous && previous.el === current) {
    previous.looks.push(look(previous.el));
    return null;
  }

  // The new element's look is recorded first, at the moment of the Tab, then the previous
  // element is judged.
  delete memory.__focusStop;
  if (current) memory.__focusStop = { el: current, label: labelOf(current), looks: [look(current)] };
  return previous ? judge(previous) : null;
}

/**
 * Walks the page with Tab and requires every stop to look different with focus than without it
 * (OBS-4). A stop counts as visible only when its computed outline, box-shadow or border-color
 * changes between the focused and the blurred state. An element with a resting shadow and no
 * focus ring is reported; the earlier check passed it because the shadow was "not none".
 *
 * An element with several Tab stops (a native date input: month, day, year and the calendar icon)
 * is judged on all of them: it is reported if any stop looks the same as the blurred element
 * (BUG-025). The stops are counted in `maxStops` like any other Tab.
 */
export async function expectVisibleFocus(page: Page, maxStops = 25): Promise<void> {
  const failures: string[] = [];
  for (let i = 0; i < maxStops; i++) {
    await page.keyboard.press("Tab");
    const failed = await page.evaluate(probeFocus, false);
    if (failed) failures.push(failed);
  }
  const last = await page.evaluate(probeFocus, true);
  if (last) failures.push(last);
  expect(
    failures,
    "elements reached by Tab whose outline, box-shadow and border-color are the same with and without focus",
  ).toEqual([]);
}
