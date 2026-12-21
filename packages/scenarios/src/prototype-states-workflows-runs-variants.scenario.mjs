// PROTOTYPE — throwaway. The states of the rejected variants A, B and C of the prototype "the
// Workflows and the Runs in the main layout" (wayfinder ticket #1755). Variant D is in the other
// prototype-states-workflows-runs-* files. Delete this file with the layout-prototype files.

import { needsYou, openRun, pointerAway, ready, viewport } from "./prototype-states-workflows-runs.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const chip = async (window, filter) => {
  await window.getByRole("button", { name: filter, exact: true }).click();
  await pointerAway(window);
};

prototypeStatesScenario({
  title: "Each state of the rejected variants of the Workflows and Runs layout prototype shows with no error",
  viewport,
  ready,
  states: [
    { id: "workflows-runs-variant-a-threads", rows: "WR-D1, WR-D7", place: "/layout-prototype?layout=A" },
    {
      id: "workflows-runs-variant-a-runs",
      rows: "WR-D1, WR-D7",
      place: "/layout-prototype?layout=A&surface=runs",
    },
    {
      id: "workflows-runs-variant-a-run-open",
      rows: "WR-D1, WR-D7",
      place: "/layout-prototype?layout=A&surface=runs",
      reach: (window) => openRun(window, "Open Instance Command"),
    },
    {
      id: "workflows-runs-variant-a-workflows",
      rows: "WR-D1, WR-D6",
      place: "/layout-prototype?layout=A&surface=workflows&workflow=implement",
    },
    { id: "workflows-runs-variant-b-all", rows: "WR-D1, WR-D2", place: "/layout-prototype?layout=B" },
    {
      id: "workflows-runs-variant-b-run-open",
      rows: "WR-D1, WR-D2",
      place: "/layout-prototype?layout=B",
      reach: async (window) => {
        await chip(window, "Runs");
        await openRun(window, "Release Notes Wording");
      },
    },
    {
      id: "workflows-runs-variant-b-needs-you",
      rows: "WR-D1, WR-D2",
      place: "/layout-prototype?layout=B",
      reach: async (window) => {
        await chip(window, needsYou);
        await openRun(window, "Release Notes Wording");
      },
    },
    {
      id: "workflows-runs-variant-b-workflows",
      rows: "WR-D1, WR-D6",
      place: "/layout-prototype?layout=B&surface=workflows&workflow=triage",
    },
    {
      id: "workflows-runs-variant-c-runs",
      rows: "WR-D1, WR-D7",
      place: "/layout-prototype?layout=C&surface=runs",
    },
    {
      id: "workflows-runs-variant-c-run-open",
      rows: "WR-D1, WR-D7",
      place: "/layout-prototype?layout=C&surface=runs",
      reach: async (window) => {
        await window.getByRole("row", { name: /CLI Output Recorder/ }).click();
        await pointerAway(window);
        await window.getByRole("button", { name: "Open workflow" }).waitFor();
      },
    },
    {
      id: "workflows-runs-variant-c-needs-you",
      rows: "WR-D1, WR-D7",
      place: "/layout-prototype?layout=C&surface=runs",
      reach: async (window) => {
        await window.getByRole("button", { name: "Needs you", exact: true }).click();
        await pointerAway(window);
        await window.getByRole("tab", { name: needsYou, selected: true }).waitFor();
      },
    },
    {
      id: "workflows-runs-variant-c-workflows",
      rows: "WR-D1, WR-D6",
      place: "/layout-prototype?layout=C&surface=workflows&workflow=follow-up",
    },
  ],
});
