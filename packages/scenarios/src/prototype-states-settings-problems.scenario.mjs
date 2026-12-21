// PROTOTYPE — throwaway. The states of the Settings pages prototype (wayfinder ticket #1739) that only
// the "Files" menu of the prototype bar set: a Settings file that does not parse, and a machine file
// with bad values. The search param `problems` holds them. Delete this file with the
// settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const billingApi = "&project=prj_billing";
const page = (name, problems, project = "") =>
  `/settings-prototype?page=${name}${project}&problems=${problems}`;
const machineDoesNotParse = (name) => page(name, "machine-parse");
const machineHasBadValues = (name) => page(name, "machine-entries");
const tall = (height) => ({ width: 1440, height });

const readOnlyWords = "settings.jsonc does not parse. Repair the file to change this setting.";

const button = (window, name) => window.getByRole("button", { name, exact: true });
const select = (window, name) => window.getByRole("combobox", { name });
const field = (window, name) => window.getByRole("textbox", { name });
const banner = (window, problems) => window.getByRole("alert").filter({ hasText: problems });

const park = (reach) => async (window) => {
  await reach(window);
  await window.mouse.move(0, 0);
};

// A window that loses the pointer closes the tooltip, and other windows open while a Scenario runs.
// The control is inert, so the hover goes to the wrapper around it.
const showsReadOnlyTooltip = (control) => async (window) => {
  await expect(async () => {
    await window.mouse.move(0, 0);
    await control(window).hover({ force: true });
    await window.getByText(readOnlyWords, { exact: true }).waitFor({ timeout: 3000 });
  }).toPass();
};

const doesNotParse = (id, rows, name, viewport) => ({
  id,
  rows,
  place: machineDoesNotParse(name),
  viewport,
  reach: (window) => banner(window, "1 problem").waitFor(),
});

const readOnlyTooltip = (id, rows, name, control, viewport) => ({
  id,
  rows,
  place: machineDoesNotParse(name),
  viewport,
  reach: showsReadOnlyTooltip(control),
});

prototypeStatesScenario({
  title:
    "Each state of the Settings pages prototype with a Settings file that has a problem shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("main"),
  states: [
    doesNotParse(
      "settings-general-file-does-not-parse",
      "SP-GE-7, SP-GE-8, SP-GE-13, SP-GE-31, SP-FR-66, SP-FR-112, SP-FR-116, SP-FR-131, SP-FR-140, SP-FR-143 to SP-FR-145, SP-FR-177, SP-FR-179, SP-FR-180",
      "general",
      tall(1650),
    ),
    readOnlyTooltip(
      "settings-general-file-does-not-parse-tooltip",
      "SP-GE-7, SP-FR-116, SP-FR-117, SP-FR-172",
      "general",
      (window) => select(window, "Thread notifications"),
    ),
    {
      id: "settings-general-file-bad-values",
      rows: "SP-GE-8, SP-GE-27, SP-FR-132, SP-FR-133, SP-FR-138, SP-FR-141, SP-FR-142, SP-FR-144 to SP-FR-146, SP-FR-178, SP-FR-181",
      place: machineHasBadValues("general"),
      viewport: tall(1650),
      reach: (window) => banner(window, "3 problems").waitFor(),
    },
    {
      id: "settings-general-bad-value-reset",
      rows: "SP-GE-27, SP-FR-138",
      place: machineHasBadValues("general"),
      viewport: tall(1650),
      reach: park(async (window) => {
        await button(window, "Reset Time format to default").click();
        await banner(window, "2 problems").waitFor();
      }),
    },
    {
      id: "settings-about-file-problems-banner",
      rows: "SP-AB-32, SP-FR-261",
      place: machineHasBadValues("about"),
      reach: (window) => banner(window, "3 problems").waitFor(),
    },
    doesNotParse("settings-chat-file-does-not-parse", "SP-CH-16, SP-FR-116", "chat"),
    doesNotParse("settings-diffs-file-does-not-parse", "SP-DI-6, SP-FR-116", "diffs"),
    doesNotParse("settings-appearance-file-does-not-parse", "SP-AP-182, SP-FR-116", "appearance", tall(2300)),
    doesNotParse(
      "settings-harnesses-file-does-not-parse",
      "SP-HA-39, SP-HA-216, SP-FR-116, SP-FR-119",
      "harnesses",
      tall(1400),
    ),
    readOnlyTooltip(
      "settings-harnesses-account-switch-file-does-not-parse-tooltip",
      "SP-HA-39, SP-FR-172",
      "harnesses",
      (window) => window.getByRole("switch", { name: "Enable Codex", exact: true }),
    ),
    readOnlyTooltip(
      "settings-harnesses-advanced-file-does-not-parse-tooltip",
      "SP-HA-216, SP-FR-172",
      "harnesses",
      (window) => select(window, "Compact idle threads"),
    ),
    doesNotParse("settings-worktrees-file-does-not-parse", "SP-FR-116, SP-FR-117", "worktrees", tall(1300)),
    readOnlyTooltip(
      "settings-worktrees-location-file-does-not-parse-tooltip",
      "SP-FR-116, SP-FR-172",
      "worktrees",
      (window) => field(window, "Worktree location"),
    ),
    {
      id: "settings-worktrees-inactive-days-bad-value",
      rows: "SP-WT-87, SP-FR-132, SP-FR-138, SP-FR-146",
      place: machineHasBadValues("worktrees"),
      viewport: tall(1400),
      reach: (window) => button(window, "Reset Delete inactive worktrees to default").waitFor(),
    },
    {
      id: "settings-frame-project-file-does-not-parse",
      rows: "SP-FR-116, SP-FR-131, SP-FR-139, SP-FR-140, SP-FR-179, SP-FR-180",
      place: page("worktrees", "project-file-parse", billingApi),
      reach: (window) => banner(window, "5 problems").waitFor(),
    },
    {
      id: "settings-frame-problems-of-two-files",
      rows: "SP-FR-136, SP-FR-137, SP-FR-139, SP-FR-146",
      place: page("worktrees", "machine-entries", billingApi),
      viewport: tall(1650),
      reach: (window) => banner(window, "7 problems").waitFor(),
    },
    {
      id: "settings-frame-machine-file-does-not-parse-project-selected",
      rows: "SP-FR-115, SP-FR-116, SP-FR-136, SP-FR-139",
      place: page("worktrees", "machine-parse", billingApi),
      reach: (window) => banner(window, "5 problems").waitFor(),
    },
    {
      id: "settings-projects-project-file-does-not-parse",
      rows: "SP-PR-86, SP-PR-87, SP-PR-189, SP-FR-131, SP-FR-140",
      place: page("projects", "project-file-parse", billingApi),
      viewport: tall(2500),
      reach: (window) => window.getByText(".cogwork/settings.jsonc is invalid").waitFor(),
    },
    doesNotParse(
      "settings-threads-file-does-not-parse",
      "SP-TH-4, SP-TH-127, SP-FR-116",
      "threads",
      tall(2200),
    ),
    readOnlyTooltip(
      "settings-threads-file-does-not-parse-tooltip",
      "SP-TH-4, SP-FR-172",
      "threads",
      (window) => field(window, "Add project base directory"),
    ),
    {
      id: "settings-threads-snooze-changed-file-does-not-parse",
      rows: "SP-TH-127",
      place: machineDoesNotParse("threads"),
      reach: park(async (window) => {
        await button(window, "Remove snooze option 1").click();
        await button(window, "Reset snooze options to default").waitFor();
        await window.getByRole("heading", { name: "Usage limits", exact: true }).scrollIntoViewIfNeeded();
      }),
    },
    {
      id: "settings-threads-title-instructions-read-only",
      rows: "SP-TH-75, SP-FR-118",
      place: machineDoesNotParse("threads"),
      reach: park(async (window) => {
        await button(window, "Advanced").click();
        await field(window, "Thread title instructions").scrollIntoViewIfNeeded();
      }),
    },
    readOnlyTooltip(
      "settings-model-picker-file-does-not-parse-tooltip",
      "SP-MP-2, SP-MP-51, SP-FR-172",
      "threads",
      (window) => window.getByRole("button", { name: /^Text generation model: / }),
    ),
    doesNotParse(
      "settings-source-control-file-does-not-parse",
      "SP-SC-69, SP-FR-116",
      "source-control",
      tall(1200),
    ),
    readOnlyTooltip(
      "settings-source-control-writing-file-does-not-parse-tooltip",
      "SP-SC-69, SP-FR-172",
      "source-control",
      (window) => select(window, "Commit and pull request writing"),
      tall(1200),
    ),
  ],
});
