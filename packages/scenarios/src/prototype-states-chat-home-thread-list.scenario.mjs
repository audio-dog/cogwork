// PROTOTYPE — throwaway. The states of the thread list of the chat home layout prototype (wayfinder
// ticket #1535). Delete this file with the layout-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/layout-prototype";
const tall = { width: 1440, height: 1300 };

const pointerToMainView = (window) => window.mouse.move(700, 200);
const closeMenu = (window) => window.mouse.click(700, 200);

const rowButton = (window, title) => window.getByRole("button", { name: new RegExp(title) });
const shelf = (window, label) => window.getByRole("button", { name: new RegExp(`^${label} \\d`) });
const folder = (window, name) => window.getByRole("button", { name, exact: true, expanded: true });

// A pin moves the row to another place in the list. A scroll to the row before the move holds a
// row that is gone, and it fails with "Element is not attached to the DOM".
const pinShows = (window, title) =>
  window
    .getByRole("listitem")
    .filter({ has: rowButton(window, title) })
    .getByRole("button", { name: "Unpin thread" })
    .waitFor({ state: "attached" });

const groupBy = async (window, view) => {
  await window.getByRole("button", { name: "View", exact: true }).click();
  await window.getByRole("menuitemradio", { name: view }).click();
};

const showView = async (window, view) => {
  await groupBy(window, view);
  await closeMenu(window);
  await window.getByRole("menuitemradio", { name: view }).waitFor({ state: "hidden" });
};

const closeFolders = async (window, names) => {
  for (const name of names) await folder(window, name).click();
  await pointerToMainView(window);
};

const showNewThreadButton = async (window, folderName, label) => {
  await folder(window, folderName).hover();
  await window.getByRole("button", { name: label }).hover();
  await window.getByText(label).waitFor();
};

const scopeTo = async (window, projects) => {
  await window.getByRole("combobox", { name: /^Projects/ }).click();
  for (const project of projects) {
    await window.getByRole("option", { name: project }).click({ modifiers: ["Shift"] });
  }
  await closeMenu(window);
  await window.getByRole("option", { name: "All projects" }).waitFor({ state: "hidden" });
};

const deleteThreads = async (window, titles) => {
  for (const title of titles) {
    await rowButton(window, title).click({ button: "right" });
    await window.getByRole("menuitem", { name: "Delete" }).click();
  }
  await pointerToMainView(window);
};

const deleteEachThread = async (window) => {
  for (const label of ["Working", "Snoozed", "Settled"]) await shelf(window, label).click();
  const rows = window.getByRole("listitem").filter({ has: window.getByRole("button") });
  while ((await rows.count()) > 0) {
    await rows.first().getByRole("button").first().click({ button: "right" });
    await window.getByRole("menuitem", { name: "Delete" }).click();
    await window.getByRole("menu").waitFor({ state: "hidden" });
  }
  await pointerToMainView(window);
};

const colonyOpenThreads = ["Section Menu Jump", "Panel Focus Loss", "Sidebar Count Badge"];

prototypeStatesScenario({
  title: "Each state of the thread list of the chat home layout prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "New thread", exact: true }),
  states: [
    {
      id: "chat-home-list-end-shelves-closed",
      rows: "LP-12, LP-34, LP-35, LP-63 to LP-65",
      place,
      reach: async (window) => {
        await pointerToMainView(window);
        await shelf(window, "Settled").scrollIntoViewIfNeeded();
        await expect(shelf(window, "Settled")).toBeInViewport({ ratio: 1 });
      },
    },
    {
      id: "chat-home-shelves-open",
      rows: "LP-33 to LP-35, LP-37, LP-52, LP-54, LP-59, LP-60",
      place,
      reach: async (window) => {
        for (const label of ["Working", "Snoozed", "Settled"]) await shelf(window, label).click();
        await pointerToMainView(window);
        await rowButton(window, "Data Folder Sort").scrollIntoViewIfNeeded();
        await expect(rowButton(window, "Data Folder Sort")).toBeInViewport({ ratio: 1 });
      },
    },
    {
      id: "chat-home-no-project-thread-pinned",
      rows: "LP-48, LP-73",
      place,
      reach: async (window) => {
        await shelf(window, "Settled").click();
        await rowButton(window, "Linear Key Regex").click({ button: "right" });
        await window.getByRole("menuitem", { name: "Pin thread" }).click();
        await pointerToMainView(window);
        await pinShows(window, "Linear Key Regex");
        await rowButton(window, "Linear Key Regex").scrollIntoViewIfNeeded();
        await expect(rowButton(window, "Chat Home Layout")).toBeInViewport({ ratio: 1 });
      },
    },
    {
      id: "chat-home-open-thread-row",
      rows: "LP-55",
      place,
      reach: async (window) => {
        await rowButton(window, "Lint Rule Pack").click();
        await window.mouse.move(650, 26);
        await window.getByRole("button", { name: "Thread actions for Lint Rule Pack" }).waitFor();
      },
    },
    {
      id: "chat-home-project-view",
      rows: "LP-38, LP-40, LP-43, LP-50, LP-59, LP-60",
      place,
      viewport: tall,
      reach: (window) => showView(window, "Project"),
    },
    {
      id: "chat-home-project-view-two-line-rows",
      rows: "LP-43, LP-51",
      place,
      viewport: tall,
      reach: async (window) => {
        await groupBy(window, "Project");
        await window.getByRole("menuitemcheckbox", { name: "Two-line rows" }).click();
        await closeMenu(window);
        await window.getByRole("menuitemradio", { name: "Project" }).waitFor({ state: "hidden" });
      },
    },
    {
      id: "chat-home-project-view-folders-closed",
      rows: "LP-40, LP-41",
      place,
      viewport: tall,
      reach: async (window) => {
        await showView(window, "Project");
        await closeFolders(window, ["cogwork", "colony", "clanker-forge"]);
        await window.getByRole("button", { name: "clanker-forge 1", exact: true }).waitFor();
      },
    },
    {
      id: "chat-home-project-view-folder-new-thread-button",
      rows: "LP-42",
      place,
      viewport: tall,
      reach: async (window) => {
        await showView(window, "Project");
        await showNewThreadButton(window, "colony", "New thread in colony");
      },
    },
    {
      id: "chat-home-project-view-closed-folder-hover",
      rows: "LP-42",
      place,
      viewport: tall,
      reach: async (window) => {
        await showView(window, "Project");
        await folder(window, "colony").click();
        await window.getByRole("button", { name: "New thread in colony" }).waitFor();
      },
    },
    {
      id: "chat-home-project-view-no-project-folder",
      rows: "LP-38",
      place,
      viewport: tall,
      reach: async (window) => {
        await shelf(window, "Settled").click();
        await rowButton(window, "Linear Key Regex").hover();
        await window.getByRole("button", { name: "Un-settle thread" }).click();
        await showView(window, "Project");
        await folder(window, "No project").waitFor();
      },
    },
    {
      id: "chat-home-worktree-view",
      rows: "LP-39, LP-40",
      place,
      viewport: tall,
      reach: (window) => showView(window, "Worktree"),
    },
    {
      id: "chat-home-worktree-view-folders-closed",
      rows: "LP-41",
      place,
      viewport: tall,
      reach: async (window) => {
        await showView(window, "Worktree");
        await closeFolders(window, [
          "paused-banner-fix",
          "project-term",
          "chat-home-layout",
          "publish-tool-cursor",
          "steer-scenario",
        ]);
        await window.getByRole("button", { name: "steer-scenario 1", exact: true }).waitFor();
      },
    },
    {
      id: "chat-home-worktree-view-folder-new-thread-button",
      rows: "LP-42",
      place,
      viewport: tall,
      reach: async (window) => {
        await showView(window, "Worktree");
        await showNewThreadButton(window, "project-term", "New thread on project-term");
      },
    },
    {
      id: "chat-home-list-empty",
      rows: "LP-44",
      place,
      reach: async (window) => {
        await deleteEachThread(window);
        await window.getByText("No threads yet").waitFor();
      },
    },
    {
      id: "chat-home-list-empty-one-project",
      rows: "LP-44",
      place,
      reach: async (window) => {
        await scopeTo(window, ["clanker-forge"]);
        await deleteThreads(window, ["Lint Rule Pack"]);
        await window.getByText("No threads in clanker-forge yet").waitFor();
      },
    },
    {
      id: "chat-home-list-empty-one-project-shelved",
      rows: "LP-36, LP-44",
      place,
      reach: async (window) => {
        await scopeTo(window, ["colony"]);
        await deleteThreads(window, colonyOpenThreads);
        await window.getByText("No active threads in colony").waitFor();
      },
    },
    {
      id: "chat-home-list-empty-two-projects",
      rows: "LP-44",
      place,
      reach: async (window) => {
        await scopeTo(window, ["colony", "clanker-forge"]);
        await shelf(window, "Working").click();
        await deleteThreads(window, [...colonyOpenThreads, "Lint Rule Pack", "Welcome Card Order"]);
        await window.getByText("No threads in these projects yet").waitFor();
      },
    },
    {
      id: "chat-home-list-empty-two-projects-shelved",
      rows: "LP-36, LP-44",
      place,
      reach: async (window) => {
        await scopeTo(window, ["colony", "clanker-forge"]);
        await deleteThreads(window, [...colonyOpenThreads, "Lint Rule Pack"]);
        await window.getByText("No active threads in these projects").waitFor();
      },
    },
  ],
});
