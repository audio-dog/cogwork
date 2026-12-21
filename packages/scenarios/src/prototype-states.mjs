// PROTOTYPE — throwaway. Opens each state of a UI prototype in the built app and saves a picture of it
// with the ID of the state as its name. The picture compare of a built screen uses these pictures
// (DC-15 of https://github.com/audio-dog/cogwork/issues/1714#issuecomment-7851319138). Delete this file
// with the last prototype-states-*.scenario.mjs file.

import { expect, test } from "./cogwork.mjs";

/**
 * @typedef {import("@playwright/test").Page} Window
 *
 * @typedef {object} PrototypeState
 * @property {string} id The name of the picture. It is unique in all the prototype Scenarios.
 * @property {string} rows The catalog rows that the state shows, as the catalog writes them.
 * @property {string} place The address of the state: the route and the search params of the prototype.
 * @property {(window: Window) => Promise<void>} [reach] The acts of a person that the place does
 *   not hold: a click that opens a menu, a hover on a row.
 * @property {{ width: number, height: number }} [viewport] A window size other than that of the Scenario.
 *
 * @typedef {object} PrototypeStates
 * @property {string} title The title of the Scenario.
 * @property {{ width: number, height: number }} viewport
 * @property {(window: Window) => import("@playwright/test").Locator} ready A control that shows
 *   when the prototype is on the screen.
 * @property {ReadonlyArray<PrototypeState>} states
 */

const millisecondsForStart = 30_000;
const millisecondsForOneState = 6_000;

// The prototypes show times that they calculate from the clock, such as "In 1 hour, 11:00 AM". A
// picture of a built screen needs the same time. An instance has the time zone UTC.
const timeOfEachPicture = new Date(Date.UTC(2026, 11, 16, 10, 0));

/**
 * Moves the clock of the window forward from the time of each picture. A prototype measures a turn
 * with the clock, so a state that shows "Worked for 7s" moves the clock while the turn runs.
 *
 * @param {Window} window
 * @param {number} seconds
 */
export const clockAfter = (window, seconds) =>
  window.clock.setFixedTime(new Date(timeOfEachPicture.getTime() + seconds * 1000));

/**
 * Does the acts while no timer of the window fires. A prototype starts a scripted reply with a
 * timer, so acts that must come before the reply do not depend on the speed of the machine.
 *
 * @param {Window} window
 * @param {() => Promise<void>} acts
 */
export const whileTimersWait = async (window, acts) => {
  await window.clock.pauseAt(timeOfEachPicture);
  try {
    await acts();
  } finally {
    await window.clock.resume();
  }
};

// The clock of Playwright adds a script to each frame. A prototype shows HTML of an agent in a frame
// that permits no script, and that frame refuses the script of the clock with this console error.
const clockScriptRefused = "Blocked script execution in 'about:srcdoc'";

// The router has a memory history, and the prototype reads its place from the hash of the window
// when it starts. `replaceState` writes the hash with no `hashchange` event: with the event, the
// prototype goes to the place before the reload, and it uses up a `jump` that the place holds.
// The reload gives each state the prototype as it starts, so no state changes the next one. The
// reload keeps the pointer and `localStorage`: a row below the pointer shows its hover, and the app
// stores the width of the sidebar.
const openPlace = async (window, place) => {
  await window.mouse.move(0, 0);
  await window.evaluate((hash) => {
    globalThis.localStorage.clear();
    globalThis.history.replaceState(globalThis.history.state, "", `#${hash}`);
  }, place);
  await window.reload();
};

const savePicture = async (window, id) => {
  const file = test.info().outputPath(`${id}.png`);
  await window.screenshot({ path: file, animations: "disabled", caret: "hide" });
  await test.info().attach(id, { path: file, contentType: "image/png" });
};

/** @param {PrototypeStates} prototype */
export const prototypeStatesScenario = ({ title, viewport, ready, states }) =>
  test(title, async ({ cogwork }) => {
    test.setTimeout(millisecondsForStart + states.length * millisecondsForOneState);
    const { window } = cogwork;
    // A jump to a setting scrolls with motion, and a picture in the middle of it is different on each
    // run. The theme of the app follows the system, and a picture must not.
    await window.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
    // Without this, a focus ring shows only while the window has the focus of the screen, and a
    // second window takes that focus at any moment.
    const devtools = await window.context().newCDPSession(window);
    await devtools.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    // A prototype reads the platform: a row for font smoothing and the ⌘ key show only on macOS.
    // The maintainer accepted the prototypes on macOS, so a picture shows that form on each machine.
    const userAgent = await window.evaluate(() => navigator.userAgent);
    await devtools.send("Emulation.setUserAgentOverride", {
      userAgent: userAgent.replace(/\([^)]*\)/, "(Macintosh; Intel Mac OS X 10_15_7)"),
      platform: "MacIntel",
    });
    const errors = [];
    window.on("pageerror", (error) => errors.push(error.message));
    window.on("console", (message) => {
      const isErrorOfThePrototype =
        message.type() === "error" && !message.text().startsWith(clockScriptRefused);
      if (isErrorOfThePrototype) errors.push(message.text());
    });

    for (const state of states) {
      await test.step(state.id, async () => {
        await window.setViewportSize(state.viewport ?? viewport);
        await window.clock.setFixedTime(timeOfEachPicture);
        await openPlace(window, state.place);
        await ready(window).waitFor();
        await state.reach?.(window);
        await window.evaluate(() => document.fonts.ready);
        await savePicture(window, state.id);
      });
    }

    expect(errors).toEqual([]);
  });
