// PROTOTYPE — throwaway. The states of Chat of the Settings pages prototype (wayfinder ticket #1739).
// Delete this file with the settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const chat = "/settings-prototype?page=chat";

const opensList = (name) => async (window) => {
  await window.getByRole("combobox", { name }).click();
  await window.getByRole("listbox").waitFor();
};

// The pointer goes to the page title after the choice, so that no control below the list shows a hover.
const chooses = (name, option, description) => async (window) => {
  await window.getByRole("combobox", { name }).click();
  await window.getByRole("option", { name: option }).click();
  await window.getByRole("heading", { level: 1 }).hover();
  await window.getByText(description).waitFor();
};

prototypeStatesScenario({
  title: "Each state of Chat of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("main"),
  states: [
    {
      id: "settings-chat",
      rows: "SP-CH-1 to SP-CH-4, SP-CH-6 to SP-CH-13",
      place: chat,
    },
    {
      id: "settings-chat-narrow-window",
      rows: "SP-CH-3, SP-CH-13, SP-FR-93",
      place: chat,
      viewport: { width: 500, height: 1000 },
    },
    {
      id: "settings-chat-advanced-open",
      rows: "SP-CH-4, SP-CH-5",
      place: chat,
      reach: async (window) => {
        await window.getByRole("button", { name: "Advanced" }).click();
        await window.getByRole("heading", { name: "Show skills in slash menu" }).waitFor();
      },
    },
    {
      id: "settings-chat-send-shortcut-open",
      rows: "SP-CH-3, SP-CH-17",
      place: chat,
      reach: opensList("Send shortcut"),
    },
    {
      id: "settings-chat-send-shortcut-for-multiline-prompts",
      rows: "SP-CH-3, SP-CH-8",
      place: chat,
      reach: chooses("Send shortcut", "Enter for multiline prompts", /Enter for single-line prompts or/),
    },
    {
      id: "settings-chat-send-shortcut-always",
      rows: "SP-CH-3, SP-CH-8",
      place: chat,
      reach: chooses("Send shortcut", "Enter always", /Press \S+ \+ Shift \+ Enter to do the opposite/),
    },
    {
      id: "settings-chat-follow-up-behavior-open",
      rows: "SP-CH-7",
      place: chat,
      reach: opensList("Follow-up behavior"),
    },
    {
      id: "settings-chat-follow-up-behavior-reset-tooltip",
      rows: "SP-CH-7",
      place: chat,
      reach: async (window) => {
        await window.getByRole("combobox", { name: "Follow-up behavior" }).click();
        await window.getByRole("option", { name: "Queue" }).click();
        await window.getByRole("button", { name: "Reset Follow-up behavior to default" }).hover();
        await window.getByText("Reset to default", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-chat-open-subagents-in-open",
      rows: "SP-CH-10",
      place: chat,
      reach: opensList("Open subagents and side chats in"),
    },
    {
      id: "settings-chat-open-subagents-in-main-view",
      rows: "SP-CH-10, SP-CH-11, SP-FR-94",
      place: chat,
      reach: chooses("Open subagents and side chats in", "Main view", /opens it in the side panel instead/),
    },
    {
      id: "settings-chat-tool-calls-open",
      rows: "SP-CH-13",
      place: chat,
      reach: opensList("Tool calls in chat"),
    },
  ],
});
