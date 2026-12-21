// PROTOTYPE — throwaway. The states of "Colors & themes" of the Appearance page of the Settings pages
// prototype (wayfinder ticket #1739). Delete this file with the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=appearance";

const pageTitle = (window) => window.getByRole("heading", { name: "Appearance", level: 1 });
const button = (window, name) => window.getByRole("button", { name, exact: true });
const pressed = (window, name) => window.getByRole("button", { name, exact: true, pressed: true });

// A pointer that stays on a control opens its tooltip 600 ms later, at a moment that the picture
// cannot know.
const movePointerAway = (window) => pageTitle(window).hover();

const hoverUntilTooltip = (name, tooltip) => async (window) => {
  await button(window, name).hover();
  await window.getByText(tooltip, { exact: true }).waitFor();
};

const focusWithKeyboard = async (window, before, name) => {
  await button(window, before).focus();
  await window.keyboard.press("Tab");
  await expect(button(window, name)).toBeFocused();
};

const openDialog = (opener, title) => async (window) => {
  await button(window, opener).click();
  await window.getByRole("dialog", { name: title }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of Colors & themes of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: pageTitle,
  states: [
    {
      id: "settings-appearance-colors-and-themes",
      rows: "SP-AP-1 to SP-AP-14, SP-AP-16, SP-AP-17, SP-AP-19 to SP-AP-22",
      place,
    },
    {
      id: "settings-appearance-color-scheme-light",
      rows: "SP-AP-5, SP-AP-7, SP-AP-8",
      place,
      reach: async (window) => {
        await button(window, "Use light mode").click();
        await pressed(window, "Use light mode").waitFor();
      },
    },
    {
      id: "settings-appearance-color-scheme-dark",
      rows: "SP-AP-6, SP-AP-7, SP-AP-8",
      place,
      reach: async (window) => {
        await button(window, "Use dark mode").click();
        await pressed(window, "Use dark mode").waitFor();
      },
    },
    {
      id: "settings-appearance-color-scheme-tile-focus",
      rows: "SP-AP-7",
      place,
      reach: (window) => focusWithKeyboard(window, "Follow the system appearance", "Use light mode"),
    },
    {
      id: "settings-appearance-theme-selected",
      rows: "SP-AP-8, SP-AP-14, SP-AP-19, SP-AP-21",
      place,
      reach: async (window) => {
        await button(window, "Use Ocean theme").click();
        await movePointerAway(window);
        await pressed(window, "Use Ocean dark mode").waitFor();
      },
    },
    {
      id: "settings-appearance-theme-owners-split",
      rows: "SP-AP-8, SP-AP-16, SP-AP-17, SP-AP-19",
      place,
      reach: async (window) => {
        await button(window, "Use Ocean theme").click();
        await button(window, "Use Ember dark mode").click();
        await movePointerAway(window);
        await pressed(window, "Use Ocean light mode").waitFor();
        await pressed(window, "Use Ember dark mode").waitFor();
      },
    },
    {
      id: "settings-appearance-theme-card-hover",
      rows: "SP-AP-13, SP-AP-15",
      place,
      reach: hoverUntilTooltip("Use Grove theme", "Use for both light and dark"),
    },
    {
      id: "settings-appearance-theme-light-circle-hover",
      rows: "SP-AP-16, SP-AP-18",
      place,
      reach: hoverUntilTooltip("Use Grove light mode", "Use for light mode only"),
    },
    {
      id: "settings-appearance-theme-dark-circle-hover",
      rows: "SP-AP-17, SP-AP-18",
      place,
      reach: hoverUntilTooltip("Use Grove dark mode", "Use for dark mode only"),
    },
    {
      id: "settings-appearance-theme-circle-focus",
      rows: "SP-AP-16, SP-AP-18",
      place,
      reach: async (window) => {
        await focusWithKeyboard(window, "Duplicate Cogwork", "Use T3 Chat light mode");
        await window.getByText("Use for light mode only", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-appearance-theme-duplicate-hover",
      rows: "SP-AP-22",
      place,
      reach: hoverUntilTooltip("Duplicate Grove", "Duplicate theme"),
    },
    {
      id: "settings-appearance-create-theme-dialog",
      rows: "SP-AP-10, SP-AP-23",
      place,
      reach: openDialog("Create theme", "Create theme"),
    },
    {
      id: "settings-appearance-duplicate-theme-dialog",
      rows: "SP-AP-22, SP-AP-23",
      place,
      reach: openDialog("Duplicate Ocean", "Create theme"),
    },
    {
      id: "settings-appearance-add-theme-dialog",
      rows: "SP-AP-11, SP-AP-24",
      place,
      reach: openDialog("Add theme", "Add a theme"),
    },
    {
      id: "settings-appearance-colors-and-themes-narrow",
      rows: "SP-AP-3, SP-AP-12",
      place,
      viewport: { width: 600, height: 1000 },
    },
    {
      id: "settings-appearance-themes-heading-wrapped",
      rows: "SP-AP-9, SP-AP-12",
      place,
      viewport: { width: 340, height: 1000 },
    },
  ],
});
