// PROTOTYPE — throwaway. The states of the lists of the left sidebar of the prototype "the Workflows
// and the Runs in the main layout" (wayfinder ticket #1755): the card of a Run thread in All, and the
// open row in each filter. Delete this file with the layout-prototype files.

import {
  closeMenu,
  list,
  needsYou,
  openRun,
  pointerAway,
  ready,
  row,
  turnOn,
  viewport,
} from "./prototype-states-workflows-runs.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const groupBy = async (window, view) => {
  await window.getByRole("button", { name: "View", exact: true }).click();
  await window.getByRole("menuitemradio", { name: view }).click();
};

const settle = async (window, title) => {
  await row(window, title).click({ button: "right" });
  await window.getByRole("menuitem", { name: "Settle thread" }).click();
};

prototypeStatesScenario({
  title: "Each state of the lists of the Workflows and Runs layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "workflows-runs-all-run-cards",
      rows: "WR-3, WR-30, WR-31, WR-44, WR-46, WR-D8, WR-Q12",
      place: list,
      reach: async (window) => {
        await row(window, "Sidebar Count Badge").scrollIntoViewIfNeeded();
        await row(window, "Sidebar Count Badge").waitFor();
      },
    },
    {
      id: "workflows-runs-all-working-shelf",
      rows: "WR-31, WR-44, WR-46",
      place: list,
      reach: async (window) => {
        await window.getByRole("button", { name: /^Working/ }).click();
        await row(window, "Welcome Card Order").scrollIntoViewIfNeeded();
        await pointerAway(window);
        await row(window, "Welcome Card Order").waitFor();
      },
    },
    {
      id: "workflows-runs-all-run-card-hover",
      rows: "WR-45, WR-47",
      place: list,
      reach: async (window) => {
        await row(window, "Open Instance Command").hover();
        await window.getByText("open-instance", { exact: true }).waitFor();
      },
    },
    {
      id: "workflows-runs-all-run-card-menu",
      rows: "WR-47, WR-Q6",
      place: list,
      reach: async (window) => {
        await row(window, "Open Instance Command").click({ button: "right" });
        await window.getByRole("menuitem", { name: "Settle thread" }).waitFor();
      },
    },
    {
      id: "workflows-runs-all-run-threads-settled",
      rows: "WR-47, WR-48, WR-70",
      place: list,
      reach: async (window) => {
        await settle(window, "Panel Focus Loss");
        await settle(window, "CLI Output Recorder");
        await window.getByRole("button", { name: /^Settled/ }).click();
        await row(window, "CLI Output Recorder").scrollIntoViewIfNeeded();
        await pointerAway(window);
        await row(window, "CLI Output Recorder").waitFor();
      },
    },
    {
      id: "workflows-runs-all-project-view",
      rows: "WR-48, WR-Q17",
      place: list,
      reach: async (window) => {
        await groupBy(window, "Project");
        await closeMenu(window);
      },
    },
    {
      id: "workflows-runs-all-project-view-two-line-rows",
      rows: "WR-44",
      place: list,
      reach: async (window) => {
        await groupBy(window, "Project");
        await window.getByRole("menuitemcheckbox", { name: "Two-line rows" }).click();
        await closeMenu(window);
      },
    },
    {
      id: "workflows-runs-all-run-open",
      rows: "WR-38, WR-42, WR-60",
      place: list,
      reach: (window) => openRun(window, "Open Instance Command"),
    },
    {
      id: "workflows-runs-runs-row-hover",
      rows: "WR-41, WR-43",
      place: list,
      reach: async (window) => {
        await turnOn(window, "Runs");
        await row(window, "Welcome Card Order").hover();
        await row(window, "Welcome Card Order").waitFor();
      },
    },
    {
      id: "workflows-runs-needs-you-run-open",
      rows: "WR-38, WR-41, WR-42",
      place: list,
      reach: async (window) => {
        await turnOn(window, needsYou);
        await openRun(window, "Open Instance Command");
      },
    },
    {
      id: "workflows-runs-needs-you-chat-thread-open",
      rows: "WR-35, WR-38, WR-39, WR-41",
      place: list,
      reach: async (window) => {
        await turnOn(window, needsYou);
        await row(window, "Flaky Banner Scenario").click();
        await pointerAway(window);
        await window
          .getByRole("navigation", { name: "Thread breadcrumb" })
          .getByText("Flaky Banner Scenario")
          .waitFor();
      },
    },
  ],
});
