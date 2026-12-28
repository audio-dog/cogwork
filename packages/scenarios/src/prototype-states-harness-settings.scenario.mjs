// PROTOTYPE — throwaway. The settings of a picture of a prototype, and the address of its state. Delete
// this file with prototype-states.mjs.

import { expect, test } from "./cogwork.mjs";
import { openPrototypeState, preparePrototypeWindow } from "./prototype-states.mjs";
import { readSettings } from "./window-probe.mjs";

const prototype = {
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "New thread", exact: true }),
};

const addressOfHome = /#\/layout-prototype$/;

const timeOf = (window) => window.evaluate(() => new Date(Date.now()).toISOString());

const scrollBarWidth = (window) =>
  window.evaluate(() => {
    const scroller = document.createElement("div");
    scroller.style.cssText = "overflow: scroll; width: 100px; height: 100px";
    document.body.append(scroller);
    const width = scroller.offsetWidth - scroller.clientWidth;
    scroller.remove();
    return width;
  });

test(
  "A prototype has the same settings for each picture, and an act does not change the address of its state",
  {
    annotation: [
      { type: "step", description: "UP-14" },
      { type: "step", description: "UP-12" },
    ],
  },
  async ({ cogwork }) => {
    const { window } = cogwork;
    await preparePrototypeWindow(window);
    await openPrototypeState(cogwork, prototype, { place: "/layout-prototype" });

    await cogwork.step("UP-14", async () => {
      expect(await timeOf(window)).toBe("2026-12-16T10:00:00.000Z");
      expect(await readSettings(window)).toMatchObject({
        timeZone: "UTC",
        isDark: false,
        hasReducedMotion: true,
        platform: "MacIntel",
      });
      expect(await scrollBarWidth(window)).toBeGreaterThan(0);
    });

    await cogwork.step("UP-12", async () => {
      await expect(window).toHaveURL(addressOfHome);
      await window.getByRole("button", { name: "cogwork", exact: true }).click();
      await expect(window.getByRole("menuitemradio", { name: "No project" })).toBeVisible();
      await expect(window).toHaveURL(addressOfHome);
    });
  },
);
