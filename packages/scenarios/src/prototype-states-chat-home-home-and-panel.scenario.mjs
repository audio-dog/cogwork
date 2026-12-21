// PROTOTYPE — throwaway. The states of the home screen and the right panel of the chat home layout
// prototype (wayfinder ticket #1535). Delete this file with the layout-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/layout-prototype";

const pointerToMainView = (window) => window.mouse.move(700, 200);
const pointerToTopBar = (window) => window.mouse.move(650, 26);

const openPanel = async (window) => {
  await window.getByRole("button", { name: "Toggle right panel" }).click();
  await window.getByRole("tab", { name: "Diff", selected: true }).waitFor();
};

const showPanelTab = async (window, tab) => {
  await openPanel(window);
  await window.getByRole("tab", { name: tab }).click();
  await pointerToTopBar(window);
  await window.getByRole("tab", { name: tab, selected: true }).waitFor();
};

prototypeStatesScenario({
  title:
    "Each state of the home screen and the right panel of the chat home layout prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "New thread", exact: true }),
  states: [
    {
      id: "chat-home-home-project-menu",
      rows: "LP-116, LP-117",
      place,
      reach: async (window) => {
        await window.getByRole("button", { name: "cogwork", exact: true }).click();
        await window.getByRole("menuitemradio", { name: "No project" }).waitFor();
      },
    },
    {
      id: "chat-home-home-no-project",
      rows: "LP-115, LP-119",
      place,
      reach: async (window) => {
        await window.getByRole("button", { name: "or start without a project" }).click();
        await pointerToMainView(window);
        await window.getByRole("heading", { name: "What should we work on?" }).waitFor();
      },
    },
    {
      id: "chat-home-home-message-typed",
      rows: "LP-121, LP-124",
      place,
      reach: async (window) => {
        const message = window.getByRole("textbox", { name: "Message" });
        await message.fill("Add a dark theme to the settings page.");
        await pointerToMainView(window);
        await expect(message).toHaveValue("Add a dark theme to the settings page.");
      },
    },
    {
      id: "chat-home-right-panel-diff",
      rows: "LP-1, LP-129, LP-147, LP-148, LP-150",
      place,
      reach: async (window) => {
        await openPanel(window);
        await pointerToTopBar(window);
      },
    },
    {
      id: "chat-home-right-panel-files",
      rows: "LP-153",
      place,
      reach: (window) => showPanelTab(window, "Files"),
    },
    {
      id: "chat-home-right-panel-terminal",
      rows: "LP-129, LP-153",
      place,
      reach: async (window) => {
        await window.getByRole("button", { name: "Toggle terminal drawer" }).click();
        await pointerToTopBar(window);
        await window.getByRole("tab", { name: "Terminal", selected: true }).waitFor();
      },
    },
    {
      id: "chat-home-right-panel-subagents",
      rows: "LP-151",
      place,
      reach: (window) => showPanelTab(window, "Subagents"),
    },
    {
      id: "chat-home-right-panel-subagents-empty",
      rows: "LP-1, LP-151",
      place,
      reach: async (window) => {
        await window.getByRole("button", { name: /Lint Rule Pack/ }).click();
        await showPanelTab(window, "Subagents");
        await window.getByText("No subagents yet").waitFor();
      },
    },
    {
      id: "chat-home-right-panel-linked",
      rows: "LP-152",
      place,
      reach: (window) => showPanelTab(window, "Linked"),
    },
    {
      id: "chat-home-right-panel-add-surface-menu",
      rows: "LP-149",
      place,
      reach: async (window) => {
        await openPanel(window);
        await window.getByRole("button", { name: "Add panel surface" }).click();
        await window.getByRole("menuitem", { name: "Side chat" }).waitFor();
      },
    },
  ],
});
