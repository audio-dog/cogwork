// PROTOTYPE — throwaway. The states of the filter row of the left sidebar of the prototype "the
// Workflows and the Runs in the main layout" (wayfinder ticket #1755): each filter, the Workflow
// filter, and the Project scope. Delete this file with the layout-prototype files.

import {
  chooseProject,
  chooseWorkflow,
  closeMenu,
  deleteEachThreadThatNeedsYou,
  deleteThread,
  list,
  needsYou,
  openWorkflowFilter,
  pointerAway,
  ready,
  turnOn,
  viewport,
  workflowFilter,
} from "./prototype-states-workflows-runs.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

prototypeStatesScenario({
  title: "Each state of the filter row of the Workflows and Runs layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "workflows-runs-all",
      rows: "WR-1 to WR-5, WR-10 to WR-15, WR-26, WR-30, WR-70, WR-71, WR-D1, WR-D2, WR-D5, WR-A8",
      place: list,
    },
    {
      id: "workflows-runs-chats",
      rows: "WR-12, WR-13, WR-32, WR-A2",
      place: list,
      reach: (window) => turnOn(window, "Chats"),
    },
    {
      id: "workflows-runs-runs",
      rows: "WR-20, WR-21, WR-29, WR-33, WR-34, WR-40, WR-50 to WR-56, WR-D3, WR-A1, WR-A3, WR-A5, WR-Q15, WR-G5",
      place: list,
      reach: (window) => turnOn(window, "Runs"),
    },
    {
      id: "workflows-runs-needs-you",
      rows: "WR-14, WR-15, WR-35, WR-39, WR-A4, WR-Q9",
      place: list,
      reach: (window) => turnOn(window, needsYou),
    },
    {
      id: "workflows-runs-needs-you-none",
      rows: "WR-14, WR-37, WR-G3",
      place: list,
      reach: async (window) => {
        await deleteEachThreadThatNeedsYou(window);
        await turnOn(window, needsYou);
      },
    },
    {
      id: "workflows-runs-chip-hover",
      rows: "WR-12",
      place: list,
      reach: async (window) => {
        await window.getByRole("button", { name: "Chats", exact: true }).hover();
        await window.getByRole("button", { name: "Chats", exact: true, pressed: false }).waitFor();
      },
    },
    {
      id: "workflows-runs-runs-workflow-filter-tooltip",
      rows: "WR-21",
      place: list,
      reach: async (window) => {
        await turnOn(window, "Runs");
        await workflowFilter(window).hover();
        await window.getByText("Filter by Workflow").waitFor();
      },
    },
    {
      id: "workflows-runs-runs-workflow-filter-menu",
      rows: "WR-22, WR-23, WR-Q8",
      place: list,
      reach: async (window) => {
        await turnOn(window, "Runs");
        await openWorkflowFilter(window);
        await pointerAway(window);
      },
    },
    {
      id: "workflows-runs-runs-workflow-chosen-menu",
      rows: "WR-23, WR-G9",
      place: list,
      reach: async (window) => {
        await turnOn(window, "Runs");
        await chooseWorkflow(window, "Implement");
        await pointerAway(window);
      },
    },
    {
      id: "workflows-runs-runs-workflow-chosen",
      rows: "WR-21, WR-22, WR-24",
      place: list,
      reach: async (window) => {
        await turnOn(window, "Runs");
        await chooseWorkflow(window, "Implement");
        await closeMenu(window);
      },
    },
    {
      id: "workflows-runs-runs-workflow-chosen-tooltip",
      rows: "WR-21",
      place: list,
      reach: async (window) => {
        await turnOn(window, "Runs");
        await chooseWorkflow(window, "Implement");
        await closeMenu(window);
        await workflowFilter(window).hover();
        await window.getByText("Implement", { exact: true }).waitFor();
      },
    },
    {
      id: "workflows-runs-all-project-scope",
      rows: "WR-36",
      place: list,
      reach: (window) => chooseProject(window, "colony"),
    },
    {
      id: "workflows-runs-runs-project-scope",
      rows: "WR-34, WR-36, WR-A10",
      place: list,
      reach: async (window) => {
        await chooseProject(window, "colony");
        await turnOn(window, "Runs");
      },
    },
    {
      id: "workflows-runs-runs-project-scope-no-run",
      rows: "WR-37, WR-G3, WR-G12",
      place: list,
      reach: async (window) => {
        await chooseProject(window, "clanker-forge");
        await turnOn(window, "Runs");
      },
    },
    {
      id: "workflows-runs-runs-workflow-chosen-no-run",
      rows: "WR-23, WR-37, WR-G3, WR-Q1",
      place: list,
      reach: async (window) => {
        await chooseProject(window, "colony");
        await turnOn(window, "Runs");
        await chooseWorkflow(window, "Retro");
        await closeMenu(window);
      },
    },
    {
      id: "workflows-runs-needs-you-project-scope",
      rows: "WR-15, WR-36, WR-Q1",
      place: list,
      reach: async (window) => {
        await chooseProject(window, "clanker-forge");
        await turnOn(window, needsYou);
      },
    },
    {
      id: "workflows-runs-chats-no-thread",
      rows: "WR-37",
      place: list,
      reach: async (window) => {
        await chooseProject(window, "clanker-forge");
        await turnOn(window, "Chats");
        await deleteThread(window, "Lint Rule Pack");
        await window.getByRole("button", { name: "Show all projects" }).waitFor();
      },
    },
  ],
});
