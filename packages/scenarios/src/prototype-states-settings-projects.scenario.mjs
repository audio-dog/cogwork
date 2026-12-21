// PROTOTYPE — throwaway. The states of the Projects page of the Settings pages prototype: the page, the
// Project record, "New threads", "Files" and "Danger" (wayfinder ticket #1739). Delete this file with
// the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const allProjects = "/settings-prototype?page=projects";
const cogwork = `${allProjects}&project=prj_cogwork`;
const docsSite = `${allProjects}&project=prj_docs`;
const billingApi = `${allProjects}&project=prj_billing`;

const page = (window) => window.getByRole("main", { name: "Settings" });

// The place has no jump: the scroll of a jump has a smooth motion that does not end while the window
// is behind a different window, and the harness can lose the jump. This is the scroll of a jump
// with no motion.
const sectionShows = async (window, name) => {
  const heading = page(window).getByRole("heading", { name, level: 2 });
  await heading.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(heading).toBeInViewport();
};

const pickModel = async (window) => {
  await page(window).getByRole("button", { name: "Model: Automatic" }).click();
  await window.getByRole("option", { name: /^Opus 5/ }).click();
  await window.getByRole("listbox").waitFor({ state: "hidden" });
  await page(window).getByRole("button", { name: "Reset Model to default" }).waitFor();
};

const pickWorkspace = async (window) => {
  await page(window).getByRole("combobox", { name: "Default workspace" }).click();
  await window.getByRole("option", { name: "New worktree" }).click();
  await window.getByRole("listbox").waitFor({ state: "hidden" });
  await page(window).getByRole("button", { name: "Reset Workspace to default" }).waitFor();
};

const openRemoveConfirmation = async (window) => {
  await sectionShows(window, "Danger");
  await page(window).getByRole("button", { name: "Remove project" }).click();
  await window.getByRole("alertdialog").waitFor();
};

const searchSettings = async (window, words) => {
  await window.getByRole("combobox", { name: "Search settings" }).fill(words);
  await window.getByRole("listbox", { name: "Settings search results" }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the Projects page of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: /^Project scope/ }),
  states: [
    {
      id: "settings-projects-all-projects",
      rows: "SP-PR-1, SP-PR-3 to SP-PR-5, SP-PR-60, SP-PR-61, SP-PR-64 to SP-PR-67, SP-PR-71, SP-PR-72, SP-PR-75",
      place: allProjects,
    },
    {
      id: "settings-projects-project",
      rows: "SP-PR-2, SP-PR-3, SP-PR-6, SP-PR-8 to SP-PR-10, SP-PR-12, SP-PR-13, SP-PR-15 to SP-PR-22, SP-PR-24",
      place: cogwork,
    },
    {
      id: "settings-projects-project-automatic-icon",
      rows: "SP-PR-11, SP-PR-13",
      place: docsSite,
    },
    {
      id: "settings-projects-project-problem-banner",
      rows: "SP-PR-88, SP-FR-144",
      place: billingApi,
    },
    {
      id: "settings-projects-project-narrow-window",
      rows: "SP-PR-9, SP-FR-93",
      place: cogwork,
      viewport: { width: 480, height: 1000 },
    },
    {
      id: "settings-projects-search-results",
      rows: "SP-PR-7",
      place: cogwork,
      reach: (window) => searchSettings(window, "project"),
    },
    {
      id: "settings-projects-project-pinned-and-archived",
      rows: "SP-PR-18 to SP-PR-20",
      place: cogwork,
      reach: async (window) => {
        await page(window).getByRole("switch", { name: "Pin project" }).click();
        await page(window).getByRole("button", { name: "Archive", exact: true }).click();
        await window.mouse.move(0, 0);
        await page(window).getByRole("button", { name: "Unarchive" }).waitFor();
      },
    },
    {
      id: "settings-projects-new-threads-model-picker",
      rows: "SP-PR-23",
      place: cogwork,
      reach: async (window) => {
        await page(window).getByRole("button", { name: "Model: Automatic" }).click();
        await window.getByRole("combobox", { name: "Search models" }).waitFor();
      },
    },
    {
      id: "settings-projects-new-threads-workspace-select",
      rows: "SP-PR-25",
      place: cogwork,
      reach: async (window) => {
        await page(window).getByRole("combobox", { name: "Default workspace" }).click();
        await window.getByRole("option", { name: "New worktree" }).waitFor();
      },
    },
    {
      id: "settings-projects-new-threads-project-values",
      rows: "SP-PR-22 to SP-PR-25",
      place: cogwork,
      reach: async (window) => {
        await pickModel(window);
        await pickWorkspace(window);
      },
    },
    {
      id: "settings-projects-new-threads-effort-menu",
      rows: "SP-PR-23",
      place: cogwork,
      reach: async (window) => {
        await pickModel(window);
        await page(window)
          .getByRole("button", { name: /^Model effort/ })
          .click();
        await window.getByRole("menu").waitFor();
      },
    },
    {
      id: "settings-projects-new-threads-reset-tooltip",
      rows: "SP-PR-22, SP-PR-24",
      place: cogwork,
      reach: async (window) => {
        await pickWorkspace(window);
        await page(window).getByRole("button", { name: "Reset Workspace to default" }).hover();
        await window.getByText("Reset to inherited value").waitFor();
      },
    },
    {
      id: "settings-projects-files-and-danger",
      rows: "SP-PR-182, SP-PR-183, SP-PR-185, SP-PR-187, SP-PR-188, SP-PR-190 to SP-PR-192",
      place: cogwork,
      reach: (window) => sectionShows(window, "Files"),
    },
    {
      id: "settings-projects-files-no-project-file",
      rows: "SP-PR-123, SP-PR-152, SP-PR-184, SP-PR-185",
      place: docsSite,
      reach: (window) => sectionShows(window, "Files"),
    },
    {
      id: "settings-projects-files-opened-notice",
      rows: "SP-PR-186",
      place: cogwork,
      reach: async (window) => {
        await page(window).getByRole("button", { name: "Open .cogwork/settings.jsonc" }).click();
        await page(window).getByRole("heading", { name: "Projects", level: 1 }).scrollIntoViewIfNeeded();
        await expect(page(window).getByText("Opened .cogwork/settings.jsonc")).toBeInViewport();
      },
    },
    {
      id: "settings-projects-remove-confirmation",
      rows: "SP-PR-193 to SP-PR-197",
      place: cogwork,
      reach: openRemoveConfirmation,
    },
    {
      id: "settings-projects-remove-confirmation-one-thread",
      rows: "SP-PR-194, SP-PR-195",
      place: docsSite,
      reach: openRemoveConfirmation,
    },
    {
      id: "settings-projects-project-removed",
      rows: "SP-PR-26, SP-PR-27, SP-PR-198",
      place: cogwork,
      reach: async (window) => {
        await openRemoveConfirmation(window);
        await window.getByRole("alertdialog").getByRole("button", { name: "Remove project" }).click();
        await window.getByRole("alertdialog").waitFor({ state: "hidden" });
        await page(window).getByText("This project is no longer available.").waitFor();
      },
    },
  ],
});
