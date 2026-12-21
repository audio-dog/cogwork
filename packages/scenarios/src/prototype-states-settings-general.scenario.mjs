// PROTOTYPE — throwaway. The states of General of the Settings pages prototype (wayfinder ticket #1739).
// Delete this file with the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const general = "/settings-prototype?page=general";
const tallWindow = { width: 1440, height: 1500 };

const opensList = (name) => async (window) => {
  await window.getByRole("combobox", { name }).click();
  await window.getByRole("listbox").waitFor();
};

prototypeStatesScenario({
  title: "Each state of General of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("main"),
  states: [
    {
      id: "settings-general",
      rows: "SP-GE-1 to SP-GE-6, SP-GE-10, SP-GE-11, SP-GE-13 to SP-GE-26",
      place: general,
    },
    {
      id: "settings-general-all-sections",
      rows: "SP-GE-1 to SP-GE-6, SP-GE-10, SP-GE-11, SP-GE-13 to SP-GE-32, SP-FR-124, SP-FR-126, SP-FR-169",
      place: general,
      viewport: tallWindow,
    },
    {
      id: "settings-general-project-selected",
      rows: "SP-GE-1, SP-FR-69",
      place: `${general}&project=prj_billing`,
    },
    {
      id: "settings-general-narrow-window",
      rows: "SP-GE-4, SP-GE-15, SP-GE-18, SP-FR-93, SP-FR-98",
      place: general,
      viewport: { width: 500, height: 1000 },
    },
    {
      id: "settings-general-thread-notifications-open",
      rows: "SP-GE-11, SP-GE-15",
      place: general,
      reach: opensList("Thread notifications"),
    },
    {
      id: "settings-general-project-order-open",
      rows: "SP-GE-11, SP-GE-18",
      place: general,
      reach: opensList("Project order"),
    },
    {
      id: "settings-general-time-format-open",
      rows: "SP-GE-11, SP-GE-27",
      place: general,
      reach: opensList("Timestamp format"),
    },
    {
      id: "settings-general-defaults-restored",
      rows: "SP-GE-13, SP-GE-15, SP-FR-66, SP-FR-112, SP-FR-167, SP-FR-204",
      place: general,
      reach: async (window) => {
        const restore = window.getByRole("button", { name: "Restore machine defaults" });
        await restore.click();
        await expect(restore).toBeDisabled();
      },
    },
    {
      id: "settings-general-opened-file-notice",
      rows: "SP-GE-32, SP-GE-34, SP-FR-65, SP-FR-129, SP-FR-175",
      place: general,
      viewport: tallWindow,
      reach: async (window) => {
        await window.getByRole("button", { name: "Open settings.jsonc" }).click();
        await window.getByText("Opened settings.jsonc").waitFor();
      },
    },
  ],
});
