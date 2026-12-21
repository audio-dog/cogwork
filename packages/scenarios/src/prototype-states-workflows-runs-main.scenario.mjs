// PROTOTYPE — throwaway. The states of the main view of the prototype "the Workflows and the Runs in
// the main layout" (wayfinder ticket #1755): a Run of each status with its banner, a queued Run, the
// Workflows button, and the Workflows mode. Delete this file with the layout-prototype files.

import { expect } from "./cogwork.mjs";
import {
  firstWorkflow,
  list,
  openRun,
  pointerAway,
  ready,
  row,
  turnOn,
  viewport,
  workflowsMode,
} from "./prototype-states-workflows-runs.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const openRunFromRuns = async (window, title) => {
  await turnOn(window, "Runs");
  await openRun(window, title);
};

const openQueuedRun = async (window) => {
  await turnOn(window, "Runs");
  await row(window, "Completion Card").click();
  await pointerAway(window);
  await window.getByText("Queued: Claude is signed out").waitFor();
};

const press = async (window, control) => {
  await window.getByRole("button", { name: control }).click();
  await pointerAway(window);
  await window.getByRole("button", { name: control, pressed: true }).waitFor();
};

const workflowCrumb = (window, name) =>
  window.getByRole("navigation", { name: "Workflow breadcrumb" }).getByText(name, { exact: true });

const eachWorkflow = [
  "Triage",
  "Implement",
  "Review",
  "Correct the findings",
  "Follow-up",
  "Granola to Issue",
  "Morning summary",
  "Escalate",
  "Retro",
  "Verify a pull request",
];

const deleteOpenWorkflow = async (window, name) => {
  await workflowCrumb(window, name).waitFor();
  await window.getByRole("button", { name: "More actions" }).click();
  await window.getByRole("menuitem", { name: "Delete" }).click();
  await workflowCrumb(window, name).waitFor({ state: "detached" });
};

prototypeStatesScenario({
  title: "Each state of the main view of the Workflows and Runs layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "workflows-runs-workflows-mode",
      rows: "WR-5, WR-63, WR-71 to WR-77, WR-79, WR-A9, WR-D6",
      place: workflowsMode,
    },
    {
      id: "workflows-runs-run-needs-approval",
      rows: "WR-38, WR-41, WR-42, WR-52, WR-60 to WR-62, WR-64, WR-D7, WR-Q2",
      place: list,
      reach: (window) => openRunFromRuns(window, "Open Instance Command"),
    },
    {
      id: "workflows-runs-run-needs-input",
      rows: "WR-53, WR-60 to WR-62, WR-64",
      place: list,
      reach: (window) => openRunFromRuns(window, "Release Notes Wording"),
    },
    {
      id: "workflows-runs-run-stopped",
      rows: "WR-50, WR-60 to WR-62",
      place: list,
      reach: (window) => openRunFromRuns(window, "CLI Output Recorder"),
    },
    {
      id: "workflows-runs-run-failed",
      rows: "WR-41, WR-51, WR-60 to WR-62, WR-Q14",
      place: list,
      reach: (window) => openRunFromRuns(window, "Run 1533 Retro"),
    },
    {
      id: "workflows-runs-run-running",
      rows: "WR-56, WR-60 to WR-62, WR-Q18",
      place: list,
      reach: (window) => openRunFromRuns(window, "Welcome Card Order"),
    },
    {
      id: "workflows-runs-run-finished",
      rows: "WR-55, WR-60 to WR-62",
      place: list,
      reach: (window) => openRunFromRuns(window, "Sidebar Count Badge"),
    },
    {
      id: "workflows-runs-run-queued",
      rows: "WR-42, WR-54, WR-65, WR-66, WR-A3",
      place: list,
      reach: openQueuedRun,
    },
    {
      id: "workflows-runs-run-queued-right-panel",
      rows: "WR-66, WR-G4",
      place: list,
      reach: async (window) => {
        await openQueuedRun(window);
        await press(window, "Toggle right panel");
      },
    },
    {
      id: "workflows-runs-run-queued-terminal",
      rows: "WR-66, WR-G4",
      place: list,
      reach: async (window) => {
        await openQueuedRun(window);
        await press(window, "Toggle terminal drawer");
      },
    },
    {
      id: "workflows-runs-run-queued-thread-details",
      rows: "WR-66, WR-G4",
      place: list,
      reach: async (window) => {
        await openQueuedRun(window);
        await press(window, "Toggle thread details");
      },
    },
    {
      id: "workflows-runs-workflows-button-tooltip",
      rows: "WR-70, WR-71",
      place: list,
      reach: async (window) => {
        await window.getByRole("button", { name: "Workflows", exact: true }).hover();
        await window.getByText("Workflows", { exact: true }).waitFor();
      },
    },
    {
      id: "workflows-runs-workflows-mode-import",
      rows: "WR-76, WR-78, WR-83",
      place: workflowsMode,
      reach: async (window) => {
        await window.getByRole("button", { name: "Import" }).click();
        await pointerAway(window);
        await workflowCrumb(window, "Import").waitFor();
      },
    },
    {
      id: "workflows-runs-workflows-mode-no-workflow",
      rows: "WR-76",
      place: firstWorkflow,
      reach: async (window) => {
        for (const name of eachWorkflow) await deleteOpenWorkflow(window, name);
        await pointerAway(window);
        await workflowCrumb(window, "No Workflow").waitFor();
      },
    },
    {
      id: "workflows-runs-workflows-mode-sidebar-closed",
      rows: "WR-80",
      place: workflowsMode,
      reach: async (window) => {
        await window.getByRole("button", { name: "Toggle Sidebar" }).click();
        await pointerAway(window);
        await expect(window.getByRole("button", { name: "Threads" })).not.toBeInViewport();
      },
    },
  ],
});
