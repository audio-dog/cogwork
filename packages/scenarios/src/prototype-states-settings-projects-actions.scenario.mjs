// PROTOTYPE — throwaway. The states of the section "Actions" and of the action editor on the Projects
// page of the Settings pages prototype (wayfinder ticket #1739). Delete this file with the
// settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const allProjects = "/settings-prototype?page=projects";
const cogwork = `${allProjects}&project=prj_cogwork`;
const billingApi = `${allProjects}&project=prj_billing`;

const page = (window) => window.getByRole("main", { name: "Settings" });
const editor = (window) => window.getByRole("dialog", { name: /^(Add|Edit) Action$/ });
const importButton = (window) => page(window).getByRole("button", { name: "Import scripts" });
const resetButton = (window) => page(window).getByRole("button", { name: "Reset Actions to default" });

// The place has no jump: the scroll of a jump has a smooth motion that does not end while the window
// is behind a different window, and the harness can lose the jump. This is the scroll of a jump
// with no motion.
const actionsShow = async (window) => {
  const heading = page(window).getByRole("heading", { name: "Actions", level: 2 });
  await heading.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(heading).toBeInViewport();
};

const openImportMenu = async (window) => {
  await importButton(window).click();
  await window.getByRole("menu").waitFor();
};

const importAction = async (window, name) => {
  await openImportMenu(window);
  await window.getByRole("menuitem", { name }).click();
  await window.getByRole("menu").waitFor({ state: "hidden" });
  await page(window)
    .getByRole("button", { name: `Edit ${name}` })
    .waitFor();
};

const openEditor = async (window, button) => {
  await page(window).getByRole("button", { name: button }).click();
  await editor(window).waitFor();
};

const openDeleteConfirmation = async (window, name) => {
  await openEditor(window, `Edit ${name}`);
  await editor(window).getByRole("button", { name: "Delete" }).click();
  await window.getByRole("alertdialog", { name: `Delete action "${name}"?` }).waitFor();
};

const deleteAction = async (window, name) => {
  await openDeleteConfirmation(window, name);
  await window.getByRole("alertdialog").getByRole("button", { name: "Delete action" }).click();
  await window.getByRole("alertdialog").waitFor({ state: "hidden" });
  await page(window)
    .getByRole("button", { name: `Edit ${name}` })
    .waitFor({ state: "hidden" });
};

const deleteEachAction = async (window) => {
  await deleteAction(window, "Test");
  await deleteAction(window, "Lint");
  await page(window).getByText("No actions configured.").waitFor();
};

const fillEditor = async (window) => {
  await openEditor(window, "Add action");
  const form = editor(window);
  await form.getByRole("button", { name: "Choose icon" }).click();
  await window.getByRole("button", { name: "Build", exact: true }).click();
  await form.getByRole("textbox", { name: "Name" }).fill("Storybook");
  await form.getByRole("textbox", { name: "Keybinding" }).press("Control+Shift+B");
  await form.getByRole("textbox", { name: "Command" }).fill("pnpm install\npnpm storybook");
  await form.getByRole("textbox", { name: "Preview URL (optional)" }).fill("http://localhost:6006");
  await form.getByRole("switch", { name: "Run automatically on worktree creation" }).click();
  await form.getByRole("switch", { name: "Wait for it to finish before the agent starts" }).click();
  await form.getByRole("switch", { name: "Run in the thread's worktree when the thread settles" }).click();
  await form
    .getByRole("switch", { name: "Stop this action when the thread settles", checked: false })
    .click();
  await form
    .getByRole("switch", { name: "Stop this action when the thread settles", checked: true })
    .waitFor();
};

prototypeStatesScenario({
  title: "Each state of the Actions of a Project of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: /^Project scope/ }),
  states: [
    {
      id: "settings-projects-actions-of-project",
      rows: "SP-PR-60 to SP-PR-62, SP-PR-64 to SP-PR-67, SP-PR-71, SP-PR-72, SP-PR-76, SP-PR-77",
      place: cogwork,
      reach: actionsShow,
    },
    {
      id: "settings-projects-actions-row-hover",
      rows: "SP-PR-73",
      place: allProjects,
      reach: async (window) => {
        await page(window).getByRole("heading", { name: "Test", level: 3 }).hover();
        await expect(page(window).getByRole("button", { name: "Edit Test" })).toBeVisible();
      },
    },
    {
      id: "settings-projects-actions-import-menu",
      rows: "SP-PR-78 to SP-PR-83, SP-PR-85",
      place: cogwork,
      reach: async (window) => {
        await actionsShow(window);
        await openImportMenu(window);
      },
    },
    {
      id: "settings-projects-actions-list-of-project",
      rows: "SP-PR-62, SP-PR-63, SP-PR-68 to SP-PR-70, SP-PR-77, SP-PR-84",
      place: cogwork,
      reach: async (window) => {
        await actionsShow(window);
        await importAction(window, "Install");
        await importAction(window, "Storybook");
        await importAction(window, "Clean");
        await window.mouse.move(0, 0);
        await importButton(window).waitFor({ state: "hidden" });
      },
    },
    {
      id: "settings-projects-actions-reset-tooltip",
      rows: "SP-PR-63",
      place: cogwork,
      reach: async (window) => {
        await actionsShow(window);
        await importAction(window, "Install");
        await resetButton(window).hover();
        await window.getByText("Reset to inherited value").waitFor();
      },
    },
    {
      id: "settings-projects-actions-empty",
      rows: "SP-PR-74",
      place: allProjects,
      reach: deleteEachAction,
    },
    {
      id: "settings-projects-actions-empty-list-of-project",
      rows: "SP-PR-253",
      place: cogwork,
      reach: async (window) => {
        await actionsShow(window);
        await deleteEachAction(window);
      },
    },
    {
      id: "settings-projects-actions-empty-list-of-project-import-menu",
      rows: "SP-PR-78, SP-PR-253",
      place: cogwork,
      reach: async (window) => {
        await actionsShow(window);
        await deleteEachAction(window);
        await openImportMenu(window);
      },
    },
    {
      id: "settings-projects-actions-project-file-rows",
      rows: "SP-PR-88, SP-PR-89",
      place: billingApi,
      reach: actionsShow,
    },
    {
      id: "settings-projects-action-editor-add",
      rows: "SP-PR-90 to SP-PR-94, SP-PR-97, SP-PR-98, SP-PR-101 to SP-PR-108, SP-PR-111, SP-PR-112, SP-PR-114",
      place: allProjects,
      reach: (window) => openEditor(window, "Add action"),
    },
    {
      id: "settings-projects-action-editor-edit",
      rows: "SP-PR-90, SP-PR-91, SP-PR-98, SP-PR-110, SP-PR-112",
      place: allProjects,
      reach: (window) => openEditor(window, "Edit Test"),
    },
    {
      id: "settings-projects-action-editor-short-window",
      rows: "SP-PR-90",
      place: allProjects,
      viewport: { width: 1440, height: 560 },
      reach: (window) => openEditor(window, "Edit Test"),
    },
    {
      id: "settings-projects-action-editor-narrow-window",
      rows: "SP-PR-110",
      place: allProjects,
      viewport: { width: 480, height: 1000 },
      reach: (window) => openEditor(window, "Edit Test"),
    },
    {
      id: "settings-projects-action-editor-keybinding-enter",
      rows: "SP-PR-252",
      place: allProjects,
      reach: async (window) => {
        await openEditor(window, "Add action");
        const keybinding = editor(window).getByRole("textbox", { name: "Keybinding" });
        await keybinding.press("Control+Enter");
        await expect(keybinding).toHaveValue("mod+enter");
      },
    },
    {
      id: "settings-projects-action-editor-icon-popover",
      rows: "SP-PR-95, SP-PR-96",
      place: allProjects,
      reach: async (window) => {
        await openEditor(window, "Add action");
        await editor(window).getByRole("button", { name: "Choose icon" }).click();
        await window.getByRole("button", { name: "Debug", exact: true }).waitFor();
      },
    },
    {
      id: "settings-projects-action-editor-name-required",
      rows: "SP-PR-109",
      place: allProjects,
      reach: async (window) => {
        await openEditor(window, "Add action");
        await editor(window).getByRole("button", { name: "Save action" }).click();
        await editor(window).getByText("Name is required.").waitFor();
      },
    },
    {
      id: "settings-projects-action-editor-command-required",
      rows: "SP-PR-109",
      place: allProjects,
      reach: async (window) => {
        await openEditor(window, "Add action");
        await editor(window).getByRole("textbox", { name: "Name" }).fill("Storybook");
        await editor(window).getByRole("button", { name: "Save action" }).click();
        await editor(window).getByText("Command is required.").waitFor();
      },
    },
    {
      id: "settings-projects-action-editor-filled",
      rows: "SP-PR-94, SP-PR-96, SP-PR-97, SP-PR-99, SP-PR-102, SP-PR-103, SP-PR-105 to SP-PR-108",
      place: allProjects,
      reach: fillEditor,
    },
    {
      id: "settings-projects-actions-action-added",
      rows: "SP-PR-65 to SP-PR-72, SP-PR-113",
      place: allProjects,
      reach: async (window) => {
        await fillEditor(window);
        await editor(window).getByRole("button", { name: "Save action" }).click();
        await page(window).getByRole("button", { name: "Edit Storybook" }).waitFor();
      },
    },
    {
      id: "settings-projects-action-delete-confirmation",
      rows: "SP-PR-115 to SP-PR-119",
      place: allProjects,
      reach: (window) => openDeleteConfirmation(window, "Test"),
    },
  ],
});
