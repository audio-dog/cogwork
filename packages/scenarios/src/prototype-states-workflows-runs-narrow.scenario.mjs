// PROTOTYPE — throwaway. The states of the narrow left sidebar of the prototype "the Workflows and the
// Runs in the main layout" (wayfinder ticket #1755): the filters as one menu. Delete this file with
// the layout-prototype files.

import {
  chooseWorkflow,
  closeMenu,
  deleteEachThreadThatNeedsYou,
  list,
  needsYou,
  pointerAway,
  ready,
  viewport,
  workflowsMode,
} from "./prototype-states-workflows-runs.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

// The app stores the width of the sidebar, so each state after the first starts narrow. The drag
// stops at the minimum width of 13rem. Keep a state with a wide sidebar out of this file.
const narrowTheSidebar = async (window) => {
  await window.getByRole("button", { name: "Resize sidebar" }).hover();
  await window.mouse.down();
  await window.mouse.move(0, 0, { steps: 4 });
  await window.mouse.up();
  await pointerAway(window);
};

const filterMenu = (window) => window.getByRole("button", { name: /^(All|Chats|Runs|Needs you)/ });

const openFilterMenu = async (window) => {
  await narrowTheSidebar(window);
  await filterMenu(window).click();
  await window.getByRole("menuitemradio", { name: "All" }).waitFor();
};

const choose = async (window, filter) => {
  await openFilterMenu(window);
  await window.getByRole("menuitemradio", { name: filter }).click();
  await closeMenu(window);
};

prototypeStatesScenario({
  title: "Each state of the narrow sidebar of the Workflows and Runs layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "workflows-runs-narrow-all",
      rows: "WR-4, WR-16 to WR-18, WR-D4, WR-A7",
      place: list,
      reach: async (window) => {
        await narrowTheSidebar(window);
        await filterMenu(window).waitFor();
      },
    },
    {
      id: "workflows-runs-narrow-nothing-needs-you",
      rows: "WR-18",
      place: list,
      reach: async (window) => {
        await narrowTheSidebar(window);
        await deleteEachThreadThatNeedsYou(window);
        await filterMenu(window).waitFor();
      },
    },
    {
      id: "workflows-runs-narrow-all-menu",
      rows: "WR-19",
      place: list,
      reach: async (window) => {
        await openFilterMenu(window);
        await pointerAway(window);
      },
    },
    {
      id: "workflows-runs-narrow-chats",
      rows: "WR-17, WR-18",
      place: list,
      reach: (window) => choose(window, "Chats"),
    },
    {
      id: "workflows-runs-narrow-runs",
      rows: "WR-10, WR-17, WR-18, WR-20, WR-40",
      place: list,
      reach: (window) => choose(window, "Runs"),
    },
    {
      id: "workflows-runs-narrow-runs-menu",
      rows: "WR-19, WR-G9",
      place: list,
      reach: async (window) => {
        await openFilterMenu(window);
        await window.getByRole("menuitemradio", { name: "Runs" }).click();
        await pointerAway(window);
        await window.getByRole("menuitemradio", { name: "Runs", checked: true }).waitFor();
      },
    },
    {
      id: "workflows-runs-narrow-runs-workflow-chosen",
      rows: "WR-10, WR-17, WR-18, WR-22, WR-24",
      place: list,
      reach: async (window) => {
        await choose(window, "Runs");
        await chooseWorkflow(window, "Implement");
        await closeMenu(window);
      },
    },
    {
      id: "workflows-runs-narrow-needs-you",
      rows: "WR-17, WR-18",
      place: list,
      reach: (window) => choose(window, needsYou),
    },
    {
      id: "workflows-runs-narrow-needs-you-menu",
      rows: "WR-19",
      place: list,
      reach: async (window) => {
        await openFilterMenu(window);
        await window.getByRole("menuitemradio", { name: needsYou }).click();
        await pointerAway(window);
        await window.getByRole("menuitemradio", { name: needsYou, checked: true }).waitFor();
      },
    },
    {
      id: "workflows-runs-narrow-workflows-mode",
      rows: "WR-80, WR-83, WR-G11",
      place: workflowsMode,
      reach: async (window) => {
        await narrowTheSidebar(window);
        await window.getByRole("button", { name: "Threads" }).waitFor();
      },
    },
  ],
});
