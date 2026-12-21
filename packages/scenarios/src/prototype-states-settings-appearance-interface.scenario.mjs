// PROTOTYPE — throwaway. The states of "Interface" of the Appearance page of the Settings pages
// prototype (wayfinder ticket #1739). Delete this file with the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=appearance";

const rowTitle = (window, name) => window.getByRole("heading", { name, exact: true, level: 3 });
const slider = (window, name) => window.getByRole("group", { name, exact: true }).getByRole("slider");
const detailsButton = (window, count) =>
  window.getByRole("button", { name: `Thread details: ${count} of 14 on`, exact: true });

const scrollTo = (title) => async (window) => {
  await rowTitle(window, title).scrollIntoViewIfNeeded();
  await expect(rowTitle(window, title)).toBeInViewport({ ratio: 1 });
};
const showSection = scrollTo("Thread details");

const openFold = async (window) => {
  await window.getByRole("button", { name: "Advanced", exact: true }).first().click();
  await scrollTo("Panel animations")(window);
};

const openSelect = (title, firstOption) => async (window) => {
  await showSection(window);
  await window.getByRole("combobox", { name: title, exact: true }).click();
  await window.getByRole("option", { name: firstOption, exact: true }).waitFor();
};

const choose = async (window, title, option) => {
  await window.getByRole("combobox", { name: title, exact: true }).click();
  await window.getByRole("option", { name: option, exact: true }).click();
  await window.getByRole("listbox").waitFor({ state: "hidden" });
};

const turnOffOneDetail = async (window) => {
  await showSection(window);
  await detailsButton(window, 11).click();
  await window.getByRole("menuitemcheckbox", { name: "Worktree", exact: true }).click();
  await window.getByRole("menuitem", { name: "Reset to default", disabled: false }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of Interface of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Appearance", level: 1 }),
  states: [
    {
      id: "settings-appearance-interface",
      rows: "SP-AP-25 to SP-AP-35, SP-AP-53, SP-AP-54, SP-AP-56 to SP-AP-58",
      place,
      reach: showSection,
    },
    {
      id: "settings-appearance-interface-slider-hover",
      rows: "SP-AP-27",
      place,
      reach: async (window) => {
        await showSection(window);
        // The thumb is above the input of the slider, so the pointer check of Playwright never passes.
        await slider(window, "Glass opacity").hover({ force: true });
      },
    },
    {
      id: "settings-appearance-interface-changed",
      rows: "SP-AP-27, SP-AP-28, SP-AP-30 to SP-AP-33, SP-AP-56, SP-AP-57, SP-AP-195",
      place,
      reach: async (window) => {
        await showSection(window);
        await slider(window, "Contrast").press("End");
        await slider(window, "Glass opacity").press("Home");
        await choose(window, "Chat width", "Wide");
        await choose(window, "HTML preview width", "Full");
        await choose(window, "Effort display", "Bars");
        await window.getByRole("switch", { name: "Render math", exact: true }).click();
        await window.getByRole("button", { name: "Reset Render math to default" }).waitFor();
      },
    },
    {
      id: "settings-appearance-interface-chat-width-options",
      rows: "SP-AP-32",
      place,
      reach: openSelect("Chat width", "Comfortable (default)"),
    },
    {
      id: "settings-appearance-interface-html-preview-width-options",
      rows: "SP-AP-33",
      place,
      reach: openSelect("HTML preview width", "Match chat (default)"),
    },
    {
      id: "settings-appearance-interface-effort-display-options",
      rows: "SP-AP-56",
      place,
      reach: openSelect("Effort display", "Word (default)"),
    },
    {
      id: "settings-appearance-interface-thread-details-menu",
      rows: "SP-AP-35 to SP-AP-51",
      place,
      reach: async (window) => {
        await showSection(window);
        await detailsButton(window, 11).click();
        await window.getByRole("menuitem", { name: "Reset to default", disabled: true }).waitFor();
      },
    },
    {
      id: "settings-appearance-interface-thread-details-menu-changed",
      rows: "SP-AP-35, SP-AP-37, SP-AP-51, SP-AP-52",
      place,
      reach: turnOffOneDetail,
    },
    {
      id: "settings-appearance-interface-thread-details-reset-hover",
      rows: "SP-AP-35, SP-AP-52",
      place,
      reach: async (window) => {
        await turnOffOneDetail(window);
        await window.keyboard.press("Escape");
        await window.getByRole("menu").waitFor({ state: "hidden" });
        await window.getByRole("button", { name: "Reset thread details to default" }).hover();
        await window.getByText("Reset to default", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-appearance-interface-advanced",
      rows: "SP-AP-58 to SP-AP-63",
      place,
      reach: openFold,
    },
    {
      id: "settings-appearance-interface-advanced-changed",
      rows: "SP-AP-60 to SP-AP-63",
      place,
      reach: async (window) => {
        await openFold(window);
        await slider(window, "Panel animation duration").press("End");
        await window.getByRole("switch", { name: "Keep composer context visible in active threads" }).click();
        await window.getByRole("button", { name: "Replay panel animation preview" }).click();
        await rowTitle(window, "Panel animations").hover();
        await window.getByText("400 ms", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-appearance-interface-narrow",
      rows: "SP-AP-27, SP-AP-32, SP-AP-35, SP-AP-54",
      place,
      viewport: { width: 600, height: 1000 },
      reach: showSection,
    },
    {
      id: "settings-appearance-interface-advanced-narrow",
      rows: "SP-AP-59",
      place,
      viewport: { width: 600, height: 1000 },
      reach: openFold,
    },
  ],
});
