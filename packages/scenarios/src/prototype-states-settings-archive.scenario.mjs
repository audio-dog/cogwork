// PROTOTYPE — throwaway. The states of the Archive page of the Settings pages prototype (wayfinder
// ticket #1739). Delete this file with the settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const allProjects = "/settings-prototype?page=archive";
const cogwork = `${allProjects}&project=prj_cogwork`;

const lastThreadOfWorktree = "Move the Control store schema to drizzle-kit";
const threads = [
  lastThreadOfWorktree,
  "Fix the flaky Scenario for the Review tab",
  "Why does the daemon restart on wake?",
  "Add idempotency keys to the invoice endpoint",
  "Upgrade the Postgres driver",
];

const page = (window) => window.getByRole("main", { name: "Settings" });
const unarchiveButton = (window, thread) => page(window).getByRole("button", { name: `Unarchive ${thread}` });
const deleteButton = (window, thread) => page(window).getByRole("button", { name: `Delete ${thread}` });
const deleteDialog = (window) => window.getByRole("alertdialog");

const unarchive = async (window, thread) => {
  await unarchiveButton(window, thread).click();
  await unarchiveButton(window, thread).waitFor({ state: "hidden" });
};

const unarchiveEach = async (window, [thread, ...rest]) => {
  if (thread === undefined) return;
  await unarchive(window, thread);
  await unarchiveEach(window, rest);
};

const openDeleteDialog = async (window, thread) => {
  await deleteButton(window, thread).click();
  await deleteDialog(window).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the Archive page of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: /^Project scope/ }),
  states: [
    {
      id: "settings-archive-all-projects",
      rows: "SP-AR-1 to SP-AR-7, SP-AR-9, SP-AR-24, SP-AR-41, SP-AR-47",
      place: allProjects,
    },
    {
      id: "settings-archive-one-project",
      rows: "SP-AR-2",
      place: cogwork,
    },
    {
      id: "settings-archive-problem-banner",
      rows: "SP-AR-46",
      place: `${allProjects}&project=prj_billing`,
    },
    {
      id: "settings-archive-no-archived-threads",
      rows: "SP-AR-2, SP-AR-21, SP-AR-22",
      place: `${allProjects}&project=prj_docs`,
    },
    {
      id: "settings-archive-narrow-row",
      rows: "SP-AR-41",
      place: allProjects,
      viewport: { width: 480, height: 1000 },
    },
    {
      id: "settings-archive-search-result",
      rows: "SP-AR-23",
      place: allProjects,
      reach: async (window) => {
        await window.getByRole("combobox", { name: "Search settings" }).fill("archived");
        await window.getByRole("option", { name: /^Archived threads/ }).waitFor();
      },
    },
    {
      id: "settings-archive-unarchive-tooltip",
      rows: "SP-AR-7, SP-AR-42",
      place: allProjects,
      reach: async (window) => {
        await unarchiveButton(window, lastThreadOfWorktree).hover();
        await window.getByText("Unarchive", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-archive-delete-tooltip",
      rows: "SP-AR-9, SP-AR-42",
      place: allProjects,
      reach: async (window) => {
        await deleteButton(window, lastThreadOfWorktree).hover();
        await window.getByText("Delete", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-archive-row-context-menu",
      rows: "SP-AR-10 to SP-AR-12, SP-AR-43",
      place: allProjects,
      reach: async (window) => {
        await page(window).getByRole("heading", { name: lastThreadOfWorktree }).click({ button: "right" });
        await window.getByRole("menuitem", { name: "Unarchive" }).waitFor();
      },
    },
    {
      id: "settings-archive-section-gone",
      rows: "SP-AR-1, SP-AR-8",
      place: allProjects,
      reach: async (window) => {
        await unarchiveEach(window, threads.slice(3));
        await window.mouse.move(0, 0);
        await page(window).getByRole("heading", { name: "billing-api" }).waitFor({ state: "hidden" });
      },
    },
    {
      id: "settings-archive-last-row-gone",
      rows: "SP-AR-8, SP-AR-21, SP-AR-22",
      place: allProjects,
      reach: async (window) => {
        await unarchiveEach(window, threads);
        await window.mouse.move(0, 0);
        await page(window).getByRole("heading", { name: "No archived threads" }).waitFor();
      },
    },
    {
      id: "settings-archive-delete-dialog-last-thread-of-worktree",
      rows: "SP-AR-13 to SP-AR-19, SP-AR-44, SP-AR-45",
      place: cogwork,
      reach: (window) => openDeleteDialog(window, lastThreadOfWorktree),
    },
    {
      id: "settings-archive-delete-dialog-worktree-checked",
      rows: "SP-AR-16, SP-AR-45",
      place: cogwork,
      reach: async (window) => {
        await openDeleteDialog(window, lastThreadOfWorktree);
        await deleteDialog(window).getByText("Delete the worktree too?").click();
        await deleteDialog(window).getByRole("checkbox", { checked: true }).waitFor();
      },
    },
    {
      id: "settings-archive-delete-dialog",
      rows: "SP-AR-13 to SP-AR-15, SP-AR-18 to SP-AR-20",
      place: cogwork,
      reach: (window) => openDeleteDialog(window, threads[1]),
    },
    {
      id: "settings-archive-thread-deleted",
      rows: "SP-AR-8, SP-AR-19",
      place: cogwork,
      reach: async (window) => {
        await openDeleteDialog(window, threads[1]);
        await deleteDialog(window).getByRole("button", { name: "Delete" }).click();
        await deleteDialog(window).waitFor({ state: "hidden" });
        await window.mouse.move(0, 0);
        await deleteButton(window, threads[1]).waitFor({ state: "hidden" });
      },
    },
  ],
});
