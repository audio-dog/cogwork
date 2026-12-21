// PROTOTYPE — throwaway. The states of the prototype "a Park and a shared problem in 'Needs you'"
// (WR-Q13 of wayfinder ticket #1767): the list "Needs you" and the group "Queued" of Runs in each of
// its three variants, and the actions of a Park and of a shared problem. The maintainer did not
// choose a variant yet. Delete this file with the layout-prototype-needs-you files.

import { expect } from "./cogwork.mjs";
import { needsYou, pointerAway, ready, turnOn, viewport } from "./prototype-states-workflows-runs.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const flat = "/layout-prototype?layout=D&needsYou=A";
const groups = "/layout-prototype?layout=D&needsYou=B";
const summary = "/layout-prototype?layout=D&needsYou=C";

const rows = "WR-Q13, WR-Q6, WR-A1, WR-A3";

// The controls of a Park have its title in their name, so the row is the button that starts with it.
const rowThatStartsWith = (window, text) => window.getByRole("button", { name: new RegExp(`^${text}`) });

// `shows` is what only this variant has in the group "Queued" for the shared problem.
const showQueued = (shows) => async (window) => {
  await turnOn(window, "Runs");
  await rowThatStartsWith(window, "Harness Limit Reads").scrollIntoViewIfNeeded();
  await pointerAway(window);
  await shows(window).waitFor();
};

const openSummary = async (window, title) => {
  await turnOn(window, needsYou);
  await rowThatStartsWith(window, title).click();
  await pointerAway(window);
  await window.getByRole("heading", { name: title }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the prototype of a Park and a shared problem in Needs you shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "needs-you-flat-list",
      rows,
      place: flat,
      reach: async (window) => {
        await turnOn(window, needsYou);
        await rowThatStartsWith(window, "Welcome Banner Check.*The check is still red").waitFor();
        await rowThatStartsWith(window, "Claude is signed out.*5 wait").waitFor();
      },
    },
    {
      id: "needs-you-flat-park-hover",
      rows,
      place: flat,
      reach: async (window) => {
        await turnOn(window, needsYou);
        await rowThatStartsWith(window, "Welcome Banner Check").hover();
        // The control is in the page with no opacity until the row is hot, so its presence proves nothing.
        await expect(window.getByRole("button", { name: "Try again: Welcome Banner Check" })).toHaveCSS(
          "opacity",
          "1",
        );
      },
    },
    {
      id: "needs-you-flat-park-open",
      rows,
      place: flat,
      reach: async (window) => {
        await turnOn(window, needsYou);
        await rowThatStartsWith(window, "Welcome Banner Check").click();
        await pointerAway(window);
        await window.getByRole("main").getByRole("button", { name: "Try again", exact: true }).waitFor();
      },
    },
    {
      id: "needs-you-flat-queued",
      rows,
      place: flat,
      reach: showQueued((window) => rowThatStartsWith(window, "Completion Card.*Claude is signed out")),
    },
    {
      id: "needs-you-groups-list",
      rows,
      place: groups,
      reach: async (window) => {
        await turnOn(window, needsYou);
        await window.getByText("Waiting for your answer").waitFor();
      },
    },
    {
      id: "needs-you-groups-after-the-actions",
      rows,
      place: groups,
      reach: async (window) => {
        await turnOn(window, needsYou);
        await window.getByRole("button", { name: "Try again", exact: true }).click();
        await window.getByRole("button", { name: "Sign in", exact: true }).click();
        await pointerAway(window);
        await window.getByText("The check is still red").waitFor({ state: "detached" });
        await window.getByText("Claude is signed out").waitFor({ state: "detached" });
      },
    },
    {
      id: "needs-you-groups-queued",
      rows,
      place: groups,
      reach: showQueued((window) => window.getByRole("button", { name: "Sign in", exact: true })),
    },
    {
      id: "needs-you-summary-list",
      rows,
      place: summary,
      reach: async (window) => {
        await turnOn(window, needsYou);
        await rowThatStartsWith(window, "The check is still red.*3 Runs").waitFor();
      },
    },
    {
      id: "needs-you-summary-cause-page",
      rows,
      place: summary,
      reach: (window) => openSummary(window, "The check is still red"),
    },
    {
      id: "needs-you-summary-problem-page",
      rows,
      place: summary,
      reach: (window) => openSummary(window, "Claude is signed out"),
    },
    {
      id: "needs-you-summary-queued",
      rows,
      place: summary,
      reach: showQueued((window) => rowThatStartsWith(window, "Claude is signed out.*5 wait")),
    },
  ],
});
