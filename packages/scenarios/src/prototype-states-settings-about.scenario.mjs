// PROTOTYPE — throwaway. The states of About of the Settings pages prototype (wayfinder ticket #1739).
// Delete this file with the settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const about = "/settings-prototype?page=about";

prototypeStatesScenario({
  title: "Each state of About of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("main"),
  states: [
    {
      id: "settings-about",
      rows: "SP-AB-1 to SP-AB-5, SP-AB-8, SP-AB-9, SP-AB-11, SP-AB-13, SP-AB-14",
      place: about,
    },
    {
      id: "settings-about-project-selected",
      rows: "SP-AB-2",
      place: `${about}&project=prj_billing`,
    },
    {
      id: "settings-about-search-results",
      rows: "SP-AB-7, SP-AB-12, SP-AB-15",
      place: about,
      reach: async (window) => {
        await window.getByRole("combobox", { name: "Search settings" }).fill("about");
        await window.getByRole("listbox", { name: "Settings search results" }).waitFor();
      },
    },
    {
      id: "settings-about-version-focused",
      rows: "SP-AB-5, SP-AB-6",
      place: about,
      reach: async (window) => {
        await window.getByRole("button", { name: "Copy version 0.1.0" }).focus();
        await window.getByText("Copy version", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-about-cogwork-command-installed",
      rows: "SP-AB-8, SP-AB-10, SP-AB-11",
      place: about,
      reach: async (window) => {
        await window.getByRole("button", { name: "Install" }).click();
        await window.getByRole("button", { name: "Remove" }).waitFor();
      },
    },
    {
      id: "settings-about-version-tooltip",
      rows: "SP-AB-5, SP-AB-6",
      place: about,
      reach: async (window) => {
        await window.getByRole("button", { name: "Copy version 0.1.0" }).hover();
        await window.getByText("Copy version", { exact: true }).waitFor();
      },
    },
  ],
});
