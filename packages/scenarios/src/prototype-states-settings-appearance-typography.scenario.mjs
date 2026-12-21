// PROTOTYPE — throwaway. The states of "Typography" of the Appearance page of the Settings pages
// prototype (wayfinder ticket #1739). Delete this file with the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=appearance";

const rowTitle = (window, name) => window.getByRole("heading", { name, exact: true, level: 3 });
const combobox = (window, name) => window.getByRole("combobox", { name, exact: true });
const option = (window, name) => window.getByRole("option", { name, exact: true });
const fontSearch = (window) => combobox(window, "Search fonts");

const scrollTo = (title) => async (window) => {
  await rowTitle(window, title).scrollIntoViewIfNeeded();
  await expect(rowTitle(window, title)).toBeInViewport({ ratio: 1 });
};
const showSection = scrollTo("Monospace font");

const openFold = async (window) => {
  await window.getByRole("button", { name: "Advanced", exact: true }).nth(1).click();
  await scrollTo("Font smoothing")(window);
};

const separateFonts = async (window) => {
  await openFold(window);
  await window.getByRole("switch", { name: "Separate fonts", exact: true }).click();
  await rowTitle(window, "Terminal font").waitFor();
  await scrollTo("Font smoothing")(window);
};

const openFontPicker = async (window, row) => {
  await scrollTo(row)(window);
  await combobox(window, `${row} family`).click();
  await fontSearch(window).waitFor();
};

const chooseFont = async (window, row, font) => {
  await openFontPicker(window, row);
  await option(window, font).click();
  await fontSearch(window).waitFor({ state: "hidden" });
};

const openSizes = (row, size, firstSize) => async (window) => {
  await scrollTo(row)(window);
  await combobox(window, size).click();
  await option(window, firstSize).waitFor();
};

const chooseSize = async (window, size, pixels) => {
  await combobox(window, size).click();
  await option(window, pixels).click();
  await window.getByRole("listbox").waitFor({ state: "hidden" });
};

const searchFonts = (text, shown) => async (window) => {
  await openFontPicker(window, "Interface font");
  await fontSearch(window).fill(text);
  await option(window, "Avenir Next").waitFor({ state: "hidden" });
  await shown(window).waitFor();
};

prototypeStatesScenario({
  title: "Each state of Typography of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Appearance", level: 1 }),
  states: [
    {
      id: "settings-appearance-typography",
      rows: "SP-AP-123 to SP-AP-140, SP-AP-152, SP-AP-153",
      place,
      reach: showSection,
    },
    {
      id: "settings-appearance-typography-advanced",
      rows: "SP-AP-153 to SP-AP-155",
      place,
      reach: openFold,
    },
    {
      id: "settings-appearance-typography-separate-fonts",
      rows: "SP-AP-124, SP-AP-139 to SP-AP-144, SP-AP-153 to SP-AP-155",
      place,
      reach: separateFonts,
    },
    {
      id: "settings-appearance-typography-changed",
      rows: "SP-AP-126 to SP-AP-132, SP-AP-136 to SP-AP-140, SP-AP-145, SP-AP-152",
      place,
      reach: async (window) => {
        await chooseFont(window, "Interface font", "Avenir Next");
        await chooseSize(window, "Interface font size", "18 px");
        await chooseFont(window, "Prompt font", "Menlo");
        await chooseSize(window, "Prompt font size", "16 px");
        await chooseFont(window, "Monospace font", "Monaco");
        await chooseSize(window, "Code font size", "15 px");
        await window.getByRole("switch", { name: "Wrap code, diffs, and file previews by default" }).click();
        await window.getByRole("button", { name: "Reset Word wrap to default" }).waitFor();
      },
    },
    {
      id: "settings-appearance-typography-font-picker",
      rows: "SP-AP-127, SP-AP-146 to SP-AP-149",
      place,
      reach: (window) => openFontPicker(window, "Interface font"),
    },
    {
      id: "settings-appearance-typography-monospace-font-picker",
      rows: "SP-AP-137, SP-AP-148, SP-AP-150",
      place,
      reach: (window) => openFontPicker(window, "Monospace font"),
    },
    {
      id: "settings-appearance-typography-prompt-font-picker",
      rows: "SP-AP-126, SP-AP-130, SP-AP-148, SP-AP-232",
      place,
      reach: async (window) => {
        await chooseFont(window, "Interface font", "Inter");
        await openFontPicker(window, "Prompt font");
        await fontSearch(window).fill("inter");
        await option(window, "Avenir Next").waitFor({ state: "hidden" });
        await option(window, "Inter System default").waitFor();
      },
    },
    {
      id: "settings-appearance-typography-font-search",
      rows: "SP-AP-147",
      place,
      reach: searchFonts("mono", (window) => option(window, "Berkeley Mono")),
    },
    {
      id: "settings-appearance-typography-font-search-empty",
      rows: "SP-AP-151",
      place,
      reach: searchFonts("zzz", (window) => window.getByText("No fonts found.")),
    },
    {
      id: "settings-appearance-typography-interface-font-sizes",
      rows: "SP-AP-128",
      place,
      reach: openSizes("Interface font", "Interface font size", "12 px"),
    },
    {
      id: "settings-appearance-typography-prompt-font-sizes",
      rows: "SP-AP-131",
      place,
      reach: openSizes("Prompt font", "Prompt font size", "12 px"),
    },
    {
      id: "settings-appearance-typography-code-font-sizes",
      rows: "SP-AP-138",
      place,
      reach: openSizes("Monospace font", "Code font size", "10 px"),
    },
    {
      id: "settings-appearance-typography-terminal-font-sizes",
      rows: "SP-AP-144",
      place,
      reach: async (window) => {
        await separateFonts(window);
        await openSizes("Terminal font", "Terminal font size", "8 px")(window);
      },
    },
    {
      id: "settings-appearance-typography-narrow",
      rows: "SP-AP-125",
      place,
      viewport: { width: 600, height: 1000 },
      reach: showSection,
    },
  ],
});
