// PROTOTYPE — throwaway. The states of the card on hover and the tooltips of a thread row of the chat
// home layout prototype (wayfinder ticket #1535). Delete this file with the layout-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/layout-prototype";

const rowButton = (window, title) => window.getByRole("button", { name: new RegExp(title) });

const showCard = async (window, title, line) => {
  await rowButton(window, title).hover();
  await window.getByText(line, { exact: true }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the card on hover of the chat home layout prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "New thread", exact: true }),
  states: [
    {
      id: "chat-home-hover-card-terminal-process",
      rows: "LP-96 to LP-98, LP-102",
      place,
      reach: (window) => showCard(window, "Chat Home Layout", "1 terminal process running"),
    },
    {
      id: "chat-home-hover-card-other-branch-warning",
      rows: "LP-96 to LP-98",
      place,
      reach: (window) =>
        showCard(window, "Section Menu Jump", "You're currently checked out on another branch."),
    },
    {
      id: "chat-home-hover-card-handed-off",
      rows: "LP-96 to LP-98",
      place,
      reach: (window) => showCard(window, "Minimap Left Side", "Handed off from Codex"),
    },
    {
      id: "chat-home-hover-card-failed",
      rows: "LP-96 to LP-98",
      place,
      reach: (window) => showCard(window, "Cursor Publish Tool", "Error occurred"),
    },
    {
      id: "chat-home-hover-card-run",
      rows: "LP-96 to LP-98",
      place,
      reach: (window) => showCard(window, "Open Instance Command", "GPT-5.6"),
    },
    {
      id: "chat-home-hover-card-no-project",
      rows: "LP-96, LP-97",
      place,
      reach: async (window) => {
        await window.getByRole("button", { name: /^Settled \d/ }).click();
        await showCard(window, "Linear Key Regex", "Sonnet 5.5");
      },
    },
    {
      id: "chat-home-row-control-tooltip",
      rows: "LP-100, LP-103",
      place,
      reach: async (window) => {
        await rowButton(window, "Cursor Publish Tool").hover();
        await window.getByRole("button", { name: "Snooze thread" }).hover();
        await window.getByText("Snooze thread", { exact: true }).waitFor();
      },
    },
  ],
});
