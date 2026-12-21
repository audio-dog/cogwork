// PROTOTYPE — throwaway. The states of the Threads page of the Settings pages prototype (wayfinder
// ticket #1739). The section "Snooze" is in prototype-states-settings-threads-snooze.scenario.mjs.
// Delete this file with the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const page = "/settings-prototype?page=threads";
const inProject = `${page}&project=prj_cogwork`;
const narrow = { width: 520, height: 1000 };

const title = (window, name) => window.getByRole("heading", { name, exact: true });
const scrollTo = (window, name) => title(window, name).scrollIntoViewIfNeeded();
const modelButton = (window, row) => window.getByRole("button", { name: new RegExp(`^${row}: `) });
const pickModel = async (window, row, harness, model) => {
  await modelButton(window, row).click();
  await window.getByRole("button", { name: harness, exact: true }).click();
  await window.getByRole("option", { name: model }).click();
  await modelButton(window, `${row} effort`).waitFor();
};
const openSelect = async (window, name, lastOption) => {
  await window.getByRole("combobox", { name }).click();
  await window.getByRole("option", { name: lastOption }).waitFor();
};
const openAdvanced = async (window) => {
  await window.getByRole("button", { name: "Advanced" }).click();
  await scrollTo(window, "Response streaming");
};
const search = async (window, words, result) => {
  await window.getByRole("combobox", { name: "Search settings" }).fill(words);
  await window.getByRole("option", { name: result }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the Threads page of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Threads", level: 1 }),
  states: [
    {
      id: "settings-threads",
      rows: "SP-TH-1, SP-TH-7 to SP-TH-14, SP-TH-16, SP-TH-17, SP-TH-23, SP-TH-24, SP-TH-37, SP-TH-38, SP-TH-40 to SP-TH-47, SP-TH-51, SP-TH-52, SP-TH-54, SP-TH-123, SP-TH-125",
      place: page,
    },
    {
      id: "settings-threads-usage-limits-to-auto-settle",
      rows: "SP-TH-25 to SP-TH-36, SP-TH-58 to SP-TH-66, SP-TH-104, SP-TH-106, SP-TH-108, SP-TH-115, SP-TH-116",
      place: page,
      reach: (window) => scrollTo(window, "Continue threads after restarts"),
    },
    {
      id: "settings-threads-text-generation",
      rows: "SP-TH-67 to SP-TH-70",
      place: page,
      reach: (window) => scrollTo(window, "Text generation model"),
    },
    {
      id: "settings-threads-advanced-open",
      rows: "SP-TH-70, SP-TH-72 to SP-TH-74, SP-TH-76, SP-TH-77",
      place: page,
      reach: openAdvanced,
    },
    {
      id: "settings-threads-title-instructions-filled",
      rows: "SP-TH-2, SP-TH-73, SP-TH-74",
      place: page,
      reach: async (window) => {
        await openAdvanced(window);
        await window
          .getByRole("textbox", { name: "Thread title instructions" })
          .fill("Use six words at most.");
        await title(window, "Thread title instructions").click();
        await window.getByRole("button", { name: "Reset Thread title instructions to default" }).waitFor();
      },
    },
    {
      id: "settings-threads-response-streaming-select-open",
      rows: "SP-TH-77",
      place: page,
      reach: async (window) => {
        await openAdvanced(window);
        await openSelect(window, "Response streaming", "Show finished paragraphs");
      },
    },
    {
      id: "settings-threads-response-streaming-full-response",
      rows: "SP-TH-2, SP-TH-76",
      place: page,
      reach: async (window) => {
        await openAdvanced(window);
        await window.getByRole("combobox", { name: "Response streaming" }).click();
        await window.getByRole("option", { name: "Wait for the full response" }).click();
        await expect(window.getByRole("combobox", { name: "Response streaming" })).toBeFocused();
        await window.getByText("Text appears once the agent finishes its turn.").waitFor();
      },
    },
    {
      id: "settings-threads-add-project-folder-filled",
      rows: "SP-TH-2, SP-TH-8, SP-TH-9",
      place: page,
      reach: async (window) => {
        await window.getByRole("textbox", { name: "Add project base directory" }).fill("~/sites");
        await title(window, "Add project starts in").click();
        await window.getByRole("button", { name: "Reset Add project starts in to default" }).waitFor();
      },
    },
    {
      id: "settings-threads-model-picker-open",
      rows: "SP-TH-14, SP-TH-110, SP-TH-111",
      place: page,
      reach: async (window) => {
        await modelButton(window, "Model").click();
        await window.getByRole("combobox", { name: "Search models" }).waitFor();
      },
    },
    {
      id: "settings-threads-model-set",
      rows: "SP-TH-2, SP-TH-13, SP-TH-14, SP-TH-119",
      place: page,
      reach: (window) => pickModel(window, "Model", "Claude", "Sonnet 5.5"),
    },
    {
      id: "settings-threads-model-effort-menu-open",
      rows: "SP-TH-14, SP-TH-119",
      place: page,
      reach: async (window) => {
        await pickModel(window, "Model", "Claude", "Sonnet 5.5");
        await modelButton(window, "Model effort").click();
        await window.getByRole("menuitemradio", { name: "Max" }).waitFor();
      },
    },
    {
      id: "settings-threads-permissions-select-open",
      rows: "SP-TH-17 to SP-TH-22",
      place: page,
      reach: (window) => openSelect(window, "Default permissions", "Full access"),
    },
    {
      id: "settings-threads-workspace-select-open",
      rows: "SP-TH-24",
      place: page,
      reach: (window) => openSelect(window, "Default workspace", "New worktree"),
    },
    {
      id: "settings-threads-row-reset-tooltip",
      rows: "SP-TH-2, SP-TH-10, SP-TH-11",
      place: page,
      reach: async (window) => {
        await window.getByRole("switch", { name: "Clone into host folders" }).click();
        await window.getByRole("button", { name: "Reset Clone into host folders to default" }).hover();
        await window.getByText("Reset to default", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-threads-fallback-model-set",
      rows: "SP-TH-2, SP-TH-26, SP-TH-27, SP-TH-120",
      place: page,
      reach: async (window) => {
        await scrollTo(window, "Continue threads after restarts");
        await pickModel(window, "Fallback model", "Codex", "GPT-5.6 mini");
      },
    },
    {
      id: "settings-threads-text-generation-model-picker-open",
      rows: "SP-TH-68, SP-TH-69",
      place: page,
      reach: async (window) => {
        await scrollTo(window, "Auto-settle");
        await modelButton(window, "Text generation model").click();
        await window.getByRole("combobox", { name: "Search models" }).waitFor();
      },
    },
    {
      id: "settings-threads-text-generation-effort-menu-open",
      rows: "SP-TH-69, SP-TH-121",
      place: page,
      reach: async (window) => {
        await scrollTo(window, "Auto-settle");
        await modelButton(window, "Text generation model effort").click();
        await window.getByRole("menuitemradio", { name: "Extra High" }).waitFor();
      },
    },
    {
      id: "settings-threads-auto-settle-inactive-off",
      rows: "SP-TH-2, SP-TH-58, SP-TH-61, SP-TH-62",
      place: page,
      reach: async (window) => {
        await scrollTo(window, "Continue threads after restarts");
        await window.getByRole("switch", { name: "Auto-settle inactive threads" }).click();
        await title(window, "Keep threads with a PR").waitFor({ state: "hidden" });
      },
    },
    {
      id: "settings-threads-auto-settle-days-changed",
      rows: "SP-TH-2, SP-TH-61, SP-TH-63, SP-TH-64",
      place: page,
      reach: async (window) => {
        await scrollTo(window, "Continue threads after restarts");
        await window.getByRole("spinbutton", { name: "Days of inactivity before auto-settle" }).fill("30");
        await window.keyboard.press("Enter");
        await window.getByRole("button", { name: "Reset Auto-settle inactive threads to default" }).waitFor();
      },
    },
    {
      id: "settings-threads-search-results-effort",
      rows: "SP-TH-6, SP-TH-119 to SP-TH-121",
      place: page,
      reach: (window) => search(window, "effort", "Text generation model effort Threads › Text generation"),
    },
    {
      id: "settings-threads-search-results-snooze",
      rows: "SP-TH-6, SP-TH-57",
      place: page,
      reach: (window) => search(window, "snooze", "Snooze options Threads › Snooze"),
    },
    {
      id: "settings-threads-search-results-keep-threads",
      rows: "SP-TH-6, SP-TH-122",
      place: page,
      reach: (window) => search(window, "keep threads", "Keep threads with a PR Threads › Auto-settle"),
    },
    {
      id: "settings-threads-jump-opens-advanced",
      rows: "SP-TH-71",
      place: `${page}&jump=setting-threads.responseStreaming`,
      reach: (window) => title(window, "Response streaming").waitFor(),
    },
    {
      id: "settings-threads-project",
      rows: "SP-TH-3, SP-TH-8, SP-TH-10, SP-TH-13, SP-TH-16, SP-TH-23, SP-TH-26, SP-TH-28, SP-TH-30, SP-TH-32, SP-TH-37, SP-TH-107, SP-TH-123",
      place: inProject,
    },
    {
      id: "settings-threads-project-restarts-to-text-generation",
      rows: "SP-TH-35, SP-TH-59, SP-TH-61, SP-TH-63, SP-TH-65, SP-TH-68",
      place: inProject,
      reach: (window) => scrollTo(window, "Text generation model"),
    },
    {
      id: "settings-threads-project-read-only-tooltip",
      rows: "SP-TH-3, SP-TH-8",
      place: inProject,
      reach: async (window) => {
        await window.getByLabel("Add project base directory").hover({ force: true });
        await window.getByText("Saved on this machine. Select All projects to change it.").waitFor();
      },
    },
    {
      id: "settings-threads-project-row-reset-tooltip",
      rows: "SP-TH-2, SP-TH-28, SP-TH-29",
      place: inProject,
      reach: async (window) => {
        await window.getByRole("switch", { name: "Runs use the fallback model" }).click();
        await window.getByRole("button", { name: "Reset Runs use the fallback model to default" }).hover();
        await window.getByText("Reset to inherited value").waitFor();
      },
    },
    {
      id: "settings-threads-project-file-problems-banner",
      rows: "SP-TH-5",
      place: `${page}&project=prj_billing`,
      reach: (window) => window.getByRole("alert").waitFor(),
    },
    {
      id: "settings-threads-narrow",
      rows: "SP-TH-1, SP-TH-9, SP-TH-17, SP-TH-24",
      place: page,
      viewport: narrow,
    },
    {
      id: "settings-threads-narrow-auto-settle",
      rows: "SP-TH-1, SP-TH-64",
      place: page,
      viewport: narrow,
      reach: (window) => scrollTo(window, "Days of inactivity before auto-settle"),
    },
    {
      id: "settings-threads-narrow-advanced-open",
      rows: "SP-TH-1, SP-TH-74, SP-TH-77",
      place: page,
      viewport: narrow,
      reach: openAdvanced,
    },
  ],
});
