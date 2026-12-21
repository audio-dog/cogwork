// PROTOTYPE — throwaway. The states of the sections "Repositories" and "Worktree layout" on the Projects
// page of the Settings pages prototype (wayfinder ticket #1739). Delete this file with the
// settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const projects = "/settings-prototype?page=projects";
const cogwork = `${projects}&project=prj_cogwork`;
const docsSite = `${projects}&project=prj_docs`;
const billingApi = `${projects}&project=prj_billing`;

const page = (window) => window.getByRole("main", { name: "Settings" });
const addFolderDialog = (window) => window.getByRole("dialog", { name: "Add folder" });
const prompt = (window) => window.getByRole("alertdialog");

// The place has no jump: the scroll of a jump has a smooth motion that does not end while the window
// is behind a different window, and the harness can lose the jump. This is the scroll of a jump
// with no motion.
const sectionShows = async (window, name) => {
  const heading = page(window).getByRole("heading", { name, level: 2 });
  await heading.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(heading).toBeInViewport();
};

const repositoriesShow = (window) => sectionShows(window, "Repositories");
const layoutShows = (window) => sectionShows(window, "Worktree layout");

const ignoreRepository = async (window) => {
  await repositoriesShow(window);
  await page(window).getByRole("switch", { name: "Ignore t3code" }).click();
  await window.mouse.move(0, 0);
  await page(window).getByRole("button", { name: "Reset Ignore .repos/t3code to default" }).waitFor();
};

const openAddFolder = async (window) => {
  await repositoriesShow(window);
  await page(window).getByRole("button", { name: "Add folder" }).click();
  await addFolderDialog(window).getByRole("textbox", { name: "Folder path" }).waitFor();
};

const pickFolder = async (window, name) => {
  await openAddFolder(window);
  await addFolderDialog(window).getByRole("button", { name, exact: true }).click();
  await window.mouse.move(0, 0);
  await addFolderDialog(window).getByRole("button", { name, exact: true }).waitFor({ state: "hidden" });
};

const openPrompt = async (window) => {
  await page(window).getByRole("button", { name: "Prototype: show the prompt" }).click();
  await prompt(window).waitFor();
};

const revokeRemoveCommand = async (window) => {
  await layoutShows(window);
  await page(window).getByRole("button", { name: "Revoke approval of the remove command" }).click();
  await window.mouse.move(0, 0);
  await page(window).getByRole("button", { name: "Approve the remove command" }).waitFor();
};

const searchSettings = async (window, words) => {
  await window.getByRole("combobox", { name: "Search settings" }).fill(words);
  await window.getByRole("listbox", { name: "Settings search results" }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the Repositories of a Project of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: /^Project scope/ }),
  states: [
    {
      id: "settings-projects-repositories",
      rows: "SP-PR-120 to SP-PR-122, SP-PR-124 to SP-PR-127, SP-PR-131 to SP-PR-133, SP-PR-135, SP-PR-136",
      place: cogwork,
      reach: repositoriesShow,
    },
    {
      id: "settings-projects-repositories-missing-folder",
      rows: "SP-PR-125, SP-PR-136",
      place: billingApi,
      reach: repositoriesShow,
    },
    {
      id: "settings-projects-repositories-empty",
      rows: "SP-PR-123, SP-PR-152",
      place: docsSite,
      reach: repositoriesShow,
    },
    {
      id: "settings-projects-repositories-ignored",
      rows: "SP-PR-127, SP-PR-129",
      place: cogwork,
      reach: ignoreRepository,
    },
    {
      id: "settings-projects-repositories-ignore-reset-tooltip",
      rows: "SP-PR-129",
      place: cogwork,
      reach: async (window) => {
        await ignoreRepository(window);
        await page(window).getByRole("button", { name: "Reset Ignore .repos/t3code to default" }).hover();
        await window.getByText("Reset to inherited value").waitFor();
      },
    },
    {
      id: "settings-projects-repositories-ignored-by-project-file",
      rows: "SP-PR-128, SP-PR-135",
      place: cogwork,
      reach: async (window) => {
        await repositoriesShow(window);
        await page(window).getByRole("switch", { name: "The Project file ignores t3code" }).click();
        await window.mouse.move(0, 0);
        await page(window).getByRole("switch", { name: "Ignore t3code", checked: true }).waitFor();
      },
    },
    {
      id: "settings-projects-repositories-suggestion-added",
      rows: "SP-PR-131, SP-PR-134",
      place: cogwork,
      reach: async (window) => {
        await repositoriesShow(window);
        await page(window).getByRole("button", { name: "Add cogwork-site to the project" }).click();
        await window.mouse.move(0, 0);
        await page(window).getByRole("button", { name: "Remove cogwork-site from the project" }).waitFor();
      },
    },
    {
      id: "settings-projects-repositories-search-results",
      rows: "SP-PR-255",
      place: cogwork,
      reach: async (window) => {
        await repositoriesShow(window);
        await searchSettings(window, "ignore");
      },
    },
    {
      id: "settings-projects-add-folder-dialog",
      rows: "SP-PR-137 to SP-PR-143, SP-PR-146, SP-PR-147, SP-PR-150",
      place: cogwork,
      reach: openAddFolder,
    },
    {
      id: "settings-projects-add-folder-dialog-folder-picked",
      rows: "SP-PR-142, SP-PR-144, SP-PR-148",
      place: cogwork,
      reach: (window) => pickFolder(window, "playground"),
    },
    {
      id: "settings-projects-add-folder-dialog-inside-project-folder",
      rows: "SP-PR-145, SP-PR-148",
      place: cogwork,
      reach: async (window) => {
        await pickFolder(window, "cogwork");
        await addFolderDialog(window).getByRole("alert").waitFor();
      },
    },
    {
      id: "settings-projects-add-folder-dialog-path-not-absolute",
      rows: "SP-PR-142, SP-PR-148",
      place: cogwork,
      reach: async (window) => {
        await openAddFolder(window);
        await addFolderDialog(window).getByRole("textbox", { name: "Folder path" }).fill("sites");
        await addFolderDialog(window).getByRole("button", { name: "Add folder", disabled: true }).waitFor();
      },
    },
    {
      id: "settings-projects-repositories-folder-added",
      rows: "SP-PR-136, SP-PR-149",
      place: cogwork,
      reach: async (window) => {
        await pickFolder(window, "playground");
        await addFolderDialog(window).getByRole("button", { name: "Add folder" }).click();
        await addFolderDialog(window).waitFor({ state: "hidden" });
        await page(window).getByRole("button", { name: "Remove playground from the project" }).waitFor();
      },
    },
    {
      id: "settings-projects-worktree-layout",
      rows: "SP-PR-151 to SP-PR-155, SP-PR-157 to SP-PR-163, SP-PR-172",
      place: cogwork,
      reach: layoutShows,
    },
    {
      id: "settings-projects-worktree-layout-one-command",
      rows: "SP-PR-152, SP-PR-157, SP-PR-172",
      place: billingApi,
      reach: layoutShows,
    },
    {
      id: "settings-projects-worktree-layout-no-command-approved",
      rows: "SP-PR-160 to SP-PR-162, SP-PR-164",
      place: cogwork,
      reach: revokeRemoveCommand,
    },
    {
      id: "settings-projects-worktree-layout-load-error",
      rows: "SP-PR-153, SP-PR-170, SP-PR-171",
      place: cogwork,
      reach: async (window) => {
        await layoutShows(window);
        await page(window).getByRole("button", { name: "Prototype: show the load error" }).click();
        await window.mouse.move(0, 0);
        await page(window).getByRole("button", { name: "Retry" }).waitFor();
      },
    },
    {
      id: "settings-projects-worktree-layout-approval-prompt",
      rows: "SP-PR-154, SP-PR-173 to SP-PR-180",
      place: cogwork,
      reach: async (window) => {
        await layoutShows(window);
        await openPrompt(window);
      },
    },
    {
      id: "settings-projects-worktree-layout-approval-prompt-two-commands",
      rows: "SP-PR-176, SP-PR-178",
      place: cogwork,
      reach: async (window) => {
        await revokeRemoveCommand(window);
        await openPrompt(window);
      },
    },
    {
      id: "settings-projects-worktree-layout-each-command-approved",
      rows: "SP-PR-159, SP-PR-162, SP-PR-180",
      place: cogwork,
      reach: async (window) => {
        await layoutShows(window);
        await openPrompt(window);
        await prompt(window).getByRole("button", { name: "Approve and continue" }).click();
        await prompt(window).waitFor({ state: "hidden" });
        await page(window).getByRole("button", { name: "Revoke approval of the create command" }).waitFor();
      },
    },
  ],
});
