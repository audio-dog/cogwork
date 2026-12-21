// PROTOTYPE — throwaway. The states of the Harnesses page, its account list and its section "Advanced"
// in the Settings pages prototype (wayfinder ticket #1739). Delete this file with the settings-prototype
// files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const machine = "/settings-prototype?page=harnesses";
const cogwork = `${machine}&project=prj_cogwork`;
const docsSite = `${machine}&project=prj_docs`;

const button = (window, name) => window.getByRole("button", { name, exact: true });
const tooltip = (window, text) => window.locator("[data-slot=tooltip-content]", { hasText: text });
const selectAccount = (window, name) => button(window, `Select ${name}`).click({ position: { x: 6, y: 6 } });
const idleCompaction = (window) => window.getByRole("combobox", { name: "Compact idle threads" });
const updateChecks = (window) => window.getByRole("switch", { name: "Check Harness versions" });
const advisory = (window) => window.getByRole("dialog", { name: "Update available" });

const park = (reach) => async (window) => {
  await reach(window);
  await window.mouse.move(0, 0);
};

const still = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  await locator.waitFor();
};

const turnOff = async (window, name) => {
  await window.getByRole("switch", { name: `Enable ${name}`, exact: true }).click();
  await button(window, `Reset ${name} enablement to default`).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the account list of the Harnesses page of the Settings prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Harnesses", level: 1 }),
  states: [
    {
      id: "settings-harnesses",
      rows: "SP-HA-1 to SP-HA-4, SP-HA-6, SP-HA-7, SP-HA-9 to SP-HA-13, SP-HA-15, SP-HA-17 to SP-HA-25, SP-HA-28, SP-HA-30 to SP-HA-32, SP-HA-34, SP-HA-35, SP-HA-41, SP-HA-49 to SP-HA-51, SP-HA-54 to SP-HA-56, SP-HA-66, SP-HA-67, SP-HA-69, SP-HA-72, SP-HA-73, SP-HA-76 to SP-HA-79, SP-HA-88, SP-HA-91 to SP-HA-94, SP-HA-97, SP-HA-99, SP-HA-105, SP-HA-106, SP-HA-304",
      place: machine,
    },
    {
      id: "settings-harnesses-project-cogwork",
      rows: "SP-HA-3, SP-HA-35, SP-HA-38",
      place: cogwork,
    },
    {
      id: "settings-harnesses-project-docs-site",
      rows: "SP-HA-3, SP-HA-26, SP-HA-33, SP-HA-35, SP-HA-37, SP-HA-38",
      place: docsSite,
    },
    {
      id: "settings-harnesses-one-column",
      rows: "SP-HA-8",
      place: machine,
      viewport: { width: 900, height: 1000 },
    },
    {
      id: "settings-harnesses-window-below-40rem",
      rows: "SP-HA-8, SP-HA-15",
      place: machine,
      viewport: { width: 600, height: 1000 },
    },
    {
      id: "settings-harnesses-advanced",
      rows: "SP-HA-209 to SP-HA-213",
      place: machine,
      reach: (window) => still(updateChecks(window)),
    },
    {
      id: "settings-harnesses-advanced-read-only-in-project",
      rows: "SP-HA-215",
      place: cogwork,
      reach: (window) => still(updateChecks(window)),
    },
    {
      id: "settings-harnesses-advanced-read-only-tooltip",
      rows: "SP-HA-215",
      place: cogwork,
      reach: async (window) => {
        await idleCompaction(window).hover({ force: true });
        await tooltip(window, "Saved on this machine. Select All projects to change it.").waitFor();
      },
    },
    {
      id: "settings-harnesses-advanced-idle-compaction-select-open",
      rows: "SP-HA-211",
      place: machine,
      reach: park(async (window) => {
        await idleCompaction(window).click();
        await window.getByRole("option", { name: "Never" }).waitFor();
      }),
    },
    {
      id: "settings-harnesses-advanced-reset-buttons",
      rows: "SP-HA-211, SP-HA-213, SP-HA-214",
      place: machine,
      reach: park(async (window) => {
        await idleCompaction(window).click();
        await window.getByRole("option", { name: "Never" }).click();
        await updateChecks(window).click();
        await still(button(window, "Reset Harness update checks to default"));
      }),
    },
    {
      id: "settings-harnesses-account-off-row-hover",
      rows: "SP-HA-18, SP-HA-33",
      place: docsSite,
      reach: async (window) => {
        await button(window, "Select Cursor").hover({ position: { x: 6, y: 6 } });
        await button(window, "Select Cursor").waitFor();
      },
    },
    {
      id: "settings-harnesses-account-off-in-project-selected",
      rows: "SP-HA-18, SP-HA-36, SP-HA-68, SP-HA-103",
      place: docsSite,
      reach: park(async (window) => {
        await selectAccount(window, "Cursor");
        await button(window, "Sign in").waitFor();
      }),
    },
    {
      id: "settings-harnesses-switch-reset-tooltip-project",
      rows: "SP-HA-37",
      place: docsSite,
      reach: async (window) => {
        await button(window, "Reset Cursor enablement to default").hover();
        await tooltip(window, "Reset to inherited value").waitFor();
      },
    },
    {
      id: "settings-harnesses-account-off-codex",
      rows: "SP-HA-26, SP-HA-36, SP-HA-37, SP-HA-68, SP-HA-69, SP-HA-307",
      place: machine,
      reach: park((window) => turnOff(window, "Codex")),
    },
    {
      id: "settings-harnesses-switch-reset-tooltip-machine",
      rows: "SP-HA-37",
      place: machine,
      reach: async (window) => {
        await turnOff(window, "Claude");
        await button(window, "Reset Claude enablement to default").hover();
        await tooltip(window, "Reset to default").waitFor();
      },
    },
    {
      id: "settings-harnesses-account-off-claude-work",
      rows: "SP-HA-36, SP-HA-70, SP-HA-71, SP-HA-307",
      place: machine,
      reach: park(async (window) => {
        await selectAccount(window, "Claude · Work");
        await turnOff(window, "Claude · Work");
      }),
    },
    {
      id: "settings-harnesses-update-all-tooltip",
      rows: "SP-HA-13, SP-HA-14",
      place: machine,
      reach: async (window) => {
        await button(window, "Update all").hover();
        await tooltip(window, "Codex").waitFor();
      },
    },
    {
      id: "settings-harnesses-after-update-all",
      rows: "SP-HA-13, SP-HA-45",
      place: machine,
      reach: park(async (window) => {
        await button(window, "Update all").click();
        await button(window, "Update all").waitFor({ state: "detached" });
      }),
    },
    {
      id: "settings-harnesses-refresh-tooltip",
      rows: "SP-HA-16",
      place: machine,
      reach: async (window) => {
        await window.getByRole("button", { name: "Refresh account status" }).hover();
        await tooltip(window, "Refresh account status").waitFor();
      },
    },
    {
      id: "settings-harnesses-checked-just-now",
      rows: "SP-HA-15",
      place: machine,
      reach: park(async (window) => {
        await window.getByRole("button", { name: "Refresh account status" }).click();
        await window.getByText("Checked just now").waitFor();
      }),
    },
    {
      id: "settings-harnesses-update-advisory-popover",
      rows: "SP-HA-41 to SP-HA-48",
      place: machine,
      reach: park(async (window) => {
        await button(window, "Update available, view details").first().click();
        await advisory(window).waitFor();
      }),
    },
    {
      id: "settings-harnesses-update-advisory-popover-in-editor",
      rows: "SP-HA-42, SP-HA-56",
      place: machine,
      reach: park(async (window) => {
        await button(window, "Update available, view details").last().click();
        await advisory(window).waitFor();
      }),
    },
    {
      id: "settings-harnesses-search-results",
      rows: "SP-HA-5",
      place: machine,
      reach: park(async (window) => {
        await window.getByRole("combobox", { name: "Search settings" }).fill("harness");
        await window.getByRole("listbox", { name: "Settings search results" }).waitFor();
      }),
    },
  ],
});
