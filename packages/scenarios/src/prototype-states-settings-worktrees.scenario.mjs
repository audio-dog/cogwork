// PROTOTYPE — throwaway. The states of the Worktrees page of the Settings pages prototype (wayfinder
// ticket #1739): the creation and branch rows, the cleanup rules, "Delete now" and the report "Last
// run". Delete this file with the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const machine = "/settings-prototype?page=worktrees";
const cogwork = `${machine}&project=prj_cogwork`;
const docsSite = `${machine}&project=prj_docs`;
const billingApi = `${machine}&project=prj_billing`;

const button = (window, name) => window.getByRole("button", { name, exact: true });
const select = (window, name) => window.getByRole("combobox", { name });
const option = (window, name) => window.getByRole("option", { name });
const field = (window, name) => window.getByRole("textbox", { name });
const days = (window, name) => window.getByRole("spinbutton", { name: `${name} in days` });
const ruleSwitch = (window, name) => window.getByRole("switch", { name, exact: true });
const tooltip = (window, text) => window.locator("[data-slot=tooltip-content]", { hasText: text });
const searchResults = (window) => window.getByRole("listbox", { name: "Settings search results" });
const lastRunFold = (window) => window.getByRole("button", { name: /^Last run/ });
const leaveField = (window) => window.getByRole("heading", { name: "Worktrees", level: 1 }).click();

const park = (reach) => async (window) => {
  await reach(window);
  await window.mouse.move(0, 0);
};

const still = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  await locator.waitFor();
};

const openCreationAdvanced = async (window) => {
  await button(window, "Advanced").first().click();
  await still(select(window, "Worktree submodules"));
};

const openCleanupAdvanced = async (window) => {
  await button(window, "Advanced").last().click();
  await still(select(window, "Keep worktrees with local changes"));
};

// The select gets the focus back after the list is gone, and then it has a focus ring.
const pick = async (window, selectName, optionName) => {
  await select(window, selectName).click();
  await option(window, optionName).click();
  await option(window, optionName).waitFor({ state: "hidden" });
  await expect(select(window, selectName)).toBeFocused();
};

const keep = (optionName, description) =>
  park(async (window) => {
    await openCleanupAdvanced(window);
    await pick(window, "Keep worktrees with local changes", optionName);
    await still(window.getByText(description));
  });

const turnOffInactive = async (window) => {
  await ruleSwitch(window, "Delete inactive worktrees").click();
  await days(window, "Delete inactive worktrees").waitFor({ state: "detached" });
};

const turnOnSettled = async (window) => {
  await openCleanupAdvanced(window);
  await ruleSwitch(window, "Delete settled worktrees").click();
  await still(days(window, "Delete settled worktrees"));
};

prototypeStatesScenario({
  title: "Each state of the Worktrees page of the Settings prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Worktrees", level: 1 }),
  states: [
    {
      id: "settings-worktrees",
      rows: "SP-WT-1 to SP-WT-5, SP-WT-7, SP-WT-8, SP-WT-11 to SP-WT-13, SP-WT-15, SP-WT-16, SP-WT-22, SP-WT-25, SP-WT-28 to SP-WT-32, SP-WT-34, SP-WT-35, SP-WT-37, SP-WT-40",
      place: machine,
    },
    {
      id: "settings-worktrees-project-cogwork",
      rows: "SP-WT-2, SP-WT-6, SP-WT-7, SP-WT-12, SP-WT-14",
      place: cogwork,
    },
    {
      id: "settings-worktrees-project-docs-site",
      rows: "SP-WT-6, SP-WT-26",
      place: docsSite,
    },
    {
      id: "settings-worktrees-project-billing-api",
      rows: "SP-WT-18, SP-WT-19, SP-WT-24, SP-WT-27",
      place: billingApi,
    },
    {
      id: "settings-worktrees-cleanup",
      rows: "SP-WT-25, SP-WT-28 to SP-WT-32, SP-WT-34, SP-WT-35, SP-WT-37, SP-WT-40 to SP-WT-42, SP-WT-48",
      place: machine,
      reach: (window) => still(button(window, "Advanced").last()),
    },
    {
      id: "settings-worktrees-cleanup-key-in-project-file",
      rows: "SP-WT-27",
      place: billingApi,
      reach: (window) => still(button(window, "Advanced").last()),
    },
    {
      id: "settings-worktrees-location-read-only-tooltip",
      rows: "SP-WT-6",
      place: cogwork,
      reach: async (window) => {
        await field(window, "Worktree location").hover({ force: true });
        await tooltip(window, "Saved on this machine. Select All projects to change it.").waitFor();
      },
    },
    {
      id: "settings-worktrees-search-branch",
      rows: "SP-WT-17, SP-WT-20",
      place: machine,
      reach: park(async (window) => {
        await select(window, "Search settings").fill("branch");
        await searchResults(window).waitFor();
      }),
    },
    {
      id: "settings-worktrees-search-cleanup-report",
      rows: "SP-WT-54",
      place: machine,
      reach: park(async (window) => {
        await select(window, "Search settings").fill("report");
        await searchResults(window).waitFor();
      }),
    },
    {
      id: "settings-worktrees-search-result-opens-advanced",
      rows: "SP-WT-8, SP-WT-9",
      place: machine,
      reach: park(async (window) => {
        await select(window, "Search settings").fill("submodules");
        await option(window, /^Submodules/).click();
        await still(select(window, "Worktree submodules"));
      }),
    },
    {
      id: "settings-worktrees-location-set",
      rows: "SP-WT-4, SP-WT-5",
      place: machine,
      reach: park(async (window) => {
        await field(window, "Worktree location").fill("~/worktrees");
        await leaveField(window);
        await button(window, "Reset Worktree location to default").waitFor();
      }),
    },
    {
      id: "settings-worktrees-creation-advanced-open",
      rows: "SP-WT-8 to SP-WT-10",
      place: machine,
      reach: park(openCreationAdvanced),
    },
    {
      id: "settings-worktrees-submodules-select-open",
      rows: "SP-WT-10",
      place: machine,
      reach: park(async (window) => {
        await openCreationAdvanced(window);
        await select(window, "Worktree submodules").click();
        await option(window, "Top level only").waitFor();
      }),
    },
    {
      id: "settings-worktrees-submodules-project-value",
      rows: "SP-WT-9",
      place: cogwork,
      reach: park(openCreationAdvanced),
    },
    {
      id: "settings-worktrees-submodules-from-project-file",
      rows: "SP-WT-9",
      place: cogwork,
      reach: park(async (window) => {
        await openCreationAdvanced(window);
        await button(window, "Reset Submodules to default").click();
        await button(window, "Reset Submodules to default").waitFor({ state: "detached" });
      }),
    },
    {
      id: "settings-worktrees-submodules-problem",
      rows: "SP-WT-24",
      place: billingApi,
      reach: park(openCreationAdvanced),
    },
    {
      id: "settings-worktrees-branch-naming-select-open",
      rows: "SP-WT-13",
      place: machine,
      reach: park(async (window) => {
        await select(window, "Worktree branch naming").click();
        await option(window, "Semantic prefix").waitFor();
      }),
    },
    {
      id: "settings-worktrees-branch-naming-semantic",
      rows: "SP-WT-13, SP-WT-14, SP-WT-21",
      place: machine,
      reach: park(async (window) => {
        await pick(window, "Worktree branch naming", "Semantic prefix");
        await button(window, "Reset Worktree branch naming to default").waitFor();
      }),
    },
    {
      id: "settings-worktrees-branch-naming-custom",
      rows: "SP-WT-13, SP-WT-18, SP-WT-19, SP-WT-21, SP-WT-23",
      place: machine,
      reach: park(async (window) => {
        await pick(window, "Worktree branch naming", "Custom instructions");
        await field(window, "Branch naming instructions").fill("Use the issue ID, then a short description.");
        await leaveField(window);
        await button(window, "Reset Branch naming instructions to default").waitFor();
      }),
    },
    {
      id: "settings-worktrees-branch-prefix-empty",
      rows: "SP-WT-15, SP-WT-16",
      place: machine,
      reach: park(async (window) => {
        await field(window, "Branch prefix").fill("");
        await leaveField(window);
        await field(window, "Branch prefix").waitFor();
      }),
    },
    {
      id: "settings-worktrees-branch-prefix-default",
      rows: "SP-WT-15, SP-WT-22",
      place: machine,
      reach: park(async (window) => {
        await button(window, "Reset Branch prefix to default").click();
        await button(window, "Reset Branch prefix to default").waitFor({ state: "detached" });
      }),
    },
    {
      id: "settings-worktrees-reset-tooltip-machine",
      rows: "SP-WT-21, SP-WT-22",
      place: machine,
      reach: async (window) => {
        await button(window, "Reset Branch prefix to default").hover();
        await tooltip(window, "Reset to default").waitFor();
      },
    },
    {
      id: "settings-worktrees-inactive-off",
      rows: "SP-WT-33, SP-WT-34",
      place: machine,
      reach: park(turnOffInactive),
    },
    {
      id: "settings-worktrees-reset-tooltip-project",
      rows: "SP-WT-21, SP-WT-26",
      place: docsSite,
      reach: async (window) => {
        await button(window, "Reset Delete inactive worktrees to default").hover();
        await tooltip(window, "Reset to inherited value").waitFor();
      },
    },
    {
      id: "settings-worktrees-inactive-one-day",
      rows: "SP-WT-31, SP-WT-32",
      place: machine,
      reach: park(async (window) => {
        await days(window, "Delete inactive worktrees").fill("1");
        await window.keyboard.press("Enter");
        await window.getByText("day", { exact: true }).waitFor();
      }),
    },
    {
      id: "settings-worktrees-no-cleanup-rule",
      rows: "SP-WT-39, SP-WT-40",
      place: docsSite,
      reach: park(async (window) => {
        await turnOffInactive(window);
        await button(window, "Project scope: docs-site").click();
        await window.getByRole("menuitemradio", { name: "All projects" }).click();
        await turnOffInactive(window);
        await window.getByText("Turn on a cleanup rule to use this.").waitFor();
      }),
    },
    {
      id: "settings-worktrees-last-run-open",
      rows: "SP-WT-41 to SP-WT-46, SP-WT-86",
      place: machine,
      reach: park(async (window) => {
        await lastRunFold(window).click();
        await still(window.getByText("The folder is in use by another process."));
      }),
    },
    {
      id: "settings-worktrees-last-run-nothing-needed-cleanup",
      rows: "SP-WT-36, SP-WT-40, SP-WT-42, SP-WT-47",
      place: machine,
      reach: park(async (window) => {
        await lastRunFold(window).click();
        await button(window, "Delete now").click();
        await still(window.getByText("Nothing needed cleanup."));
      }),
    },
    {
      id: "settings-worktrees-last-run-keyboard-focus",
      rows: "SP-WT-88",
      place: machine,
      reach: async (window) => {
        await button(window, "Delete now").focus();
        await window.keyboard.press("Tab");
        await still(lastRunFold(window));
      },
    },
    {
      id: "settings-worktrees-cleanup-advanced-open",
      rows: "SP-WT-48 to SP-WT-53",
      place: machine,
      reach: park(openCleanupAdvanced),
    },
    {
      id: "settings-worktrees-keep-when-select-open",
      rows: "SP-WT-52",
      place: machine,
      reach: park(async (window) => {
        await openCleanupAdvanced(window);
        await select(window, "Keep worktrees with local changes").click();
        await option(window, "Edited tracked files").waitFor();
      }),
    },
    {
      id: "settings-worktrees-keep-when-any-local-files",
      rows: "SP-WT-52, SP-WT-53",
      place: machine,
      reach: keep("Any local files", "Includes ignored files, except node_modules."),
    },
    {
      id: "settings-worktrees-keep-when-edited-tracked-files",
      rows: "SP-WT-52, SP-WT-53",
      place: machine,
      reach: keep("Edited tracked files", "Deletes untracked and ignored files, including .env."),
    },
    {
      id: "settings-worktrees-settled-on",
      rows: "SP-WT-49, SP-WT-50",
      place: machine,
      reach: park(turnOnSettled),
    },
    {
      id: "settings-worktrees-settled-zero-days",
      rows: "SP-WT-50",
      place: machine,
      reach: park(async (window) => {
        await turnOnSettled(window);
        await days(window, "Delete settled worktrees").fill("0");
        await window.keyboard.press("Enter");
        await still(days(window, "Delete settled worktrees"));
      }),
    },
  ],
});
