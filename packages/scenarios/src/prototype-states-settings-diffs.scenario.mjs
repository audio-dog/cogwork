// PROTOTYPE — throwaway. The states of Diffs & pull requests of the Settings pages prototype (wayfinder
// ticket #1739). Delete this file with the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const diffs = "/settings-prototype?page=diffs";

const opensList = (name) => async (window) => {
  await window.getByRole("combobox", { name }).click();
  await window.getByRole("listbox").waitFor();
};

prototypeStatesScenario({
  title: "Each state of Diffs & pull requests of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("main"),
  states: [
    {
      id: "settings-diffs",
      rows: "SP-DI-1 to SP-DI-6, SP-DI-9, SP-DI-10",
      place: diffs,
    },
    {
      id: "settings-diffs-narrow-window",
      rows: "SP-DI-2, SP-DI-4, SP-DI-6, SP-DI-10, SP-FR-93",
      place: diffs,
      viewport: { width: 500, height: 1000 },
    },
    {
      id: "settings-diffs-layout-open",
      rows: "SP-DI-2",
      place: diffs,
      reach: opensList("Diff layout"),
    },
    {
      id: "settings-diffs-file-state-open",
      rows: "SP-DI-4",
      place: diffs,
      reach: opensList("Default diff file state"),
    },
    {
      id: "settings-diffs-colors-open",
      rows: "SP-DI-6 to SP-DI-8",
      place: diffs,
      reach: opensList("Diff colors"),
    },
    {
      id: "settings-diffs-colors-blue-and-orange",
      rows: "SP-DI-6, SP-DI-8",
      place: diffs,
      reach: async (window) => {
        const colors = window.getByRole("combobox", { name: "Diff colors" });
        await colors.click();
        await window.getByRole("option", { name: "Blue & orange" }).click();
        await expect(colors).toContainText("Blue & orange");
      },
    },
  ],
});
