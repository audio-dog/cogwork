// PROTOTYPE — throwaway. What the Scenarios of the open thread of the chat home layout prototype
// (wayfinder ticket #1535) share: the place, and the acts that open a thread.
// Delete this file with the layout-prototype files.

import { expect } from "./cogwork.mjs";

/** @typedef {import("@playwright/test").Page} Window */

export const place = "/layout-prototype";

export const viewport = { width: 1440, height: 1000 };

/** @param {Window} window */
export const ready = (window) => window.getByRole("button", { name: "or start without a project" });

// An empty place of the header. A pointer that stays on a row after a click shows the hover controls
// of the row in the picture.
/** @param {Window} window */
export const restPointer = (window) => window.mouse.move(700, 26);

/** @param {Window} window */
const timeline = (window) => window.getByRole("region", { name: "Messages", exact: true });

// The scroller follows a change of height one frame later, and it hides its scrollbar thumb for 180 ms
// after that. No role shows that.
/** @param {Window} window */
const scrollRests = async (window) => {
  await window.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await timeline(window).and(window.locator("[data-autoscrolling]")).waitFor({ state: "detached" });
};

/** @param {import("@playwright/test").Locator} image */
export const loaded = (image) => expect(image).toHaveJSProperty("complete", true);

/** @param {Window} window */
const diagram = (window) => window.getByRole("button", { name: "Expand diagram" });

/** @param {Window} window */
const replyImage = (window) => window.getByRole("img", { name: "The timeline with a folded turn" });

// The parts that get their height after the thread opens. The scroller follows them to the end.
/** @type {Record<string, (window: Window) => Promise<void>>} */
const lateParts = {
  "Chat Home Layout": async (window) => {
    // The frame of the HTML render is 160px high until its page loads.
    await expect(window.getByTitle("Fold states")).not.toHaveJSProperty("offsetHeight", 160);
    await loaded(replyImage(window));
  },
  "Reply Formatting": async (window) => {
    await diagram(window).waitFor();
    await loaded(replyImage(window));
  },
};

/** @param {Window} window */
const atEnd = (window) =>
  timeline(window).and(window.locator('[data-scrollable~="end"]')).waitFor({ state: "detached" });

// The scroller goes back to the end after a scroll that no wheel started, so the wheel moves first.
/** @param {Window} window @param {import("@playwright/test").Locator} target */
export const scrollTo = async (window, target) => {
  await timeline(window).hover();
  await window.mouse.wheel(0, -100_000);
  await target.scrollIntoViewIfNeeded();
};

/** @param {Window} window @param {string} title */
export const prompt = (window, title) => window.getByRole("textbox", { name: `Message ${title}` });

/**
 * @param {Window} window
 * @param {string} title
 * @param {string} [under] The sidebar tab or the closed section that holds the row of the thread.
 */
export const openThread = async (window, title, under) => {
  if (under) await window.getByRole("button", { name: new RegExp(`^${under}( \\d+)?$`) }).click();
  await window
    .getByRole("button", { name: new RegExp(title) })
    .first()
    .click();
  await prompt(window, title).waitFor();
  await lateParts[title]?.(window);
  await atEnd(window);
  await restPointer(window);
};

/**
 * @param {string} title
 * @param {(window: Window) => Promise<void>} [steps]
 * @param {{ under?: string, pointerStays?: boolean }} [options] `pointerStays` is for a state that
 *   shows what the pointer is on.
 */
export const inThread =
  (title, steps, { under, pointerStays = false } = {}) =>
  async (window) => {
    await openThread(window, title, under);
    await steps?.(window);
    if (!pointerStays) await restPointer(window);
    await scrollRests(window);
  };

/** @param {Window} window @param {string} title @param {string} text */
export const send = async (window, title, text) => {
  await prompt(window, title).fill(text);
  await prompt(window, title).press("Enter");
};

/** @param {Window} window @param {string} title @param {string} text */
export const queue = async (window, title, text) => {
  await prompt(window, title).fill(text);
  await prompt(window, title).press("ControlOrMeta+Enter");
};

// The diagram of an earlier turn of "Chat Home Layout" gets its height after the turn shows.
/** @param {Window} window */
export const loadEarlierTurns = async (window) => {
  await window.getByRole("button", { name: "Load earlier turns" }).click();
  await diagram(window).waitFor();
};
