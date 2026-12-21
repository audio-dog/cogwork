// PROTOTYPE — throwaway. The states of the Keybindings page of the Settings pages prototype (wayfinder
// ticket #1739): the page, the search, the file button and the "New keybinding" row.
// Delete this file with the settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=keybindings";
// The harness gives the window the platform of macOS, where the main modifier key is Meta.
const chordWithNoRow = "Meta+Shift+K";
const chordOfThreeComposerRows = "Meta+Enter";

const button = (window, name) => window.getByRole("button", { name });
const pageSearch = (window) => window.getByRole("searchbox", { name: "Search keybindings" });
const commandMenu = (window) => window.getByRole("dialog", { name: "Command" });
const commandOption = (window, label) => commandMenu(window).getByRole("option", { name: label });
const keyField = (window, label) => window.getByRole("textbox", { name: `Keybinding for ${label}` });
// The tooltip popup of Base UI has no role.
const tooltip = (window, words) => window.locator("[data-slot=tooltip-content]").filter({ hasText: words });
// A click can remove the control under the pointer. The row that comes below the pointer then gets
// its hover look late, so the picture is not the same on each run.
const movePointerAway = (window) =>
  window.getByRole("navigation", { name: "Settings sections" }).getByText("Agents", { exact: true }).hover();

const openNewRow = async (window) => {
  await button(window, "Add keybinding").click();
  await commandOption(window, /^Appearance: Cycle/).waitFor();
};

const closeCommandMenu = async (window) => {
  await window.keyboard.press("Escape");
  await commandMenu(window).waitFor({ state: "hidden" });
};

const searchCommands = async (window, query) => {
  await openNewRow(window);
  await commandMenu(window).getByRole("combobox", { name: "Search" }).fill(query);
  await commandOption(window, /^Appearance: Cycle/).waitFor({ state: "hidden" });
};

const selectThreadStop = async (window) => {
  await openNewRow(window);
  await commandOption(window, /^Thread: Stop/).click();
  await window.getByRole("combobox", { name: "Command" }).filter({ hasText: "Thread: Stop" }).waitFor();
};

const recordForThreadStop = async (window, chord) => {
  await selectThreadStop(window);
  await keyField(window, "Thread: Stop").click();
  await window.getByPlaceholder("Press shortcut").waitFor();
  await window.keyboard.press(chord);
  await window.getByRole("button", { name: "Save", disabled: false }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the Keybindings page of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Navigation", level: 2 }),
  states: [
    {
      id: "settings-keybindings",
      rows: "SP-KB-1 to SP-KB-3, SP-KB-7, SP-KB-11, SP-KB-12, SP-KB-17, SP-KB-18, SP-KB-31, SP-KB-35, SP-KB-38, SP-KB-39, SP-KB-75, SP-KB-76, SP-KB-116",
      place,
    },
    {
      id: "settings-keybindings-all-groups",
      rows: "SP-KB-18 to SP-KB-30, SP-KB-33, SP-KB-34, SP-KB-41, SP-KB-70 to SP-KB-73, SP-KB-77",
      place,
      viewport: { width: 1440, height: 7200 },
    },
    {
      id: "settings-keybindings-project-selected",
      rows: "SP-KB-3, SP-KB-6",
      place: `${place}&project=prj_cogwork`,
    },
    {
      id: "settings-keybindings-project-picker-menu",
      rows: "SP-KB-4, SP-KB-5",
      place,
      reach: async (window) => {
        await button(window, "Project scope: All projects").click();
        await window.getByRole("menuitemradio", { name: "billing-api" }).waitFor();
      },
    },
    {
      id: "settings-keybindings-sidebar-search-entries",
      rows: "SP-KB-112",
      place,
      reach: async (window) => {
        await window.getByRole("combobox", { name: "Search settings" }).fill("mod+k");
        await window.getByRole("option", { name: /Command Palette: Toggle/ }).waitFor();
      },
    },
    {
      id: "settings-keybindings-jump-to-row",
      rows: "SP-KB-37, SP-KB-113",
      place: `${place}&jump=keybinding-terminal.toggle`,
      reach: async (window) => {
        const row = window.getByRole("heading", { name: "Terminal: Toggle" });
        await row.scrollIntoViewIfNeeded();
        await row.waitFor();
      },
    },
    {
      id: "settings-keybindings-narrow",
      rows: "SP-KB-2, SP-KB-7, SP-KB-17, SP-KB-31, SP-KB-35, SP-KB-38",
      place,
      viewport: { width: 420, height: 1000 },
    },
    {
      id: "settings-keybindings-search",
      rows: "SP-KB-7, SP-KB-8, SP-KB-27",
      place,
      reach: async (window) => {
        await pageSearch(window).fill("usage");
        await window.getByRole("heading", { name: "Navigation", level: 2 }).waitFor({ state: "hidden" });
        await window.getByRole("heading", { name: "Usage: Toggle" }).waitFor();
      },
    },
    {
      id: "settings-keybindings-search-no-match",
      rows: "SP-KB-16",
      place,
      reach: async (window) => {
        await pageSearch(window).fill("zzz");
        await window.getByText("No keybindings match your search.").waitFor();
      },
    },
    {
      id: "settings-keybindings-file-button-tooltip",
      rows: "SP-KB-13",
      place,
      reach: async (window) => {
        await button(window, "Open keybindings.jsonc").hover();
        await tooltip(window, "Open keybindings.jsonc").waitFor();
      },
    },
    {
      id: "settings-keybindings-file-opened-status",
      rows: "SP-KB-14",
      place,
      reach: async (window) => {
        await button(window, "Open keybindings.jsonc").click();
        await window.getByRole("status").filter({ hasText: "Opened keybindings.jsonc" }).waitFor();
      },
    },
    {
      id: "settings-keybindings-file-fold-open",
      rows: "SP-KB-116, SP-KB-117",
      place,
      reach: async (window) => {
        await button(window, /^Prototype: the file/).click();
        await window.getByLabel("keybindings.jsonc, read-only").waitFor();
      },
    },
    {
      id: "settings-keybindings-new-row",
      rows: "SP-KB-11, SP-KB-98 to SP-KB-101, SP-KB-103, SP-KB-104, SP-KB-106, SP-KB-108, SP-KB-109, SP-KB-323",
      place,
      reach: openNewRow,
    },
    {
      id: "settings-keybindings-new-row-command-search",
      rows: "SP-KB-101, SP-KB-103, SP-KB-104",
      place,
      reach: async (window) => {
        await searchCommands(window, "usage");
        await commandOption(window, /^Usage: Period: 90 days/).waitFor();
      },
    },
    {
      id: "settings-keybindings-new-row-command-search-no-match",
      rows: "SP-KB-102",
      place,
      reach: async (window) => {
        await searchCommands(window, "zzz");
        await commandMenu(window).getByText("No results found.").waitFor();
      },
    },
    {
      id: "settings-keybindings-new-row-command-menu-closed",
      rows: "SP-KB-98 to SP-KB-100, SP-KB-106, SP-KB-108, SP-KB-109",
      place,
      reach: async (window) => {
        await openNewRow(window);
        await closeCommandMenu(window);
      },
    },
    {
      id: "settings-keybindings-new-row-with-page-search",
      rows: "SP-KB-7, SP-KB-98",
      place,
      reach: async (window) => {
        await pageSearch(window).fill("zzz");
        await openNewRow(window);
        await closeCommandMenu(window);
        await window.getByText("No keybindings match your search.").waitFor();
      },
    },
    {
      id: "settings-keybindings-new-row-command-selected",
      rows: "SP-KB-99, SP-KB-100, SP-KB-106, SP-KB-111",
      place,
      reach: async (window) => {
        await selectThreadStop(window);
        await movePointerAway(window);
        await keyField(window, "Thread: Stop").waitFor();
      },
    },
    {
      id: "settings-keybindings-new-row-recording",
      rows: "SP-KB-106",
      place,
      reach: async (window) => {
        await selectThreadStop(window);
        await keyField(window, "Thread: Stop").click();
        await window.getByPlaceholder("Press shortcut").waitFor();
      },
    },
    {
      id: "settings-keybindings-new-row-ready-to-save",
      rows: "SP-KB-106, SP-KB-108",
      place,
      reach: (window) => recordForThreadStop(window, chordWithNoRow),
    },
    {
      id: "settings-keybindings-new-row-conflict",
      rows: "SP-KB-107",
      place,
      reach: async (window) => {
        await recordForThreadStop(window, chordOfThreeComposerRows);
        await window.getByLabel(/^Conflicts with Composer/).waitFor();
      },
    },
    {
      id: "settings-keybindings-new-row-cancel-tooltip",
      rows: "SP-KB-109, SP-KB-110",
      place,
      reach: async (window) => {
        await openNewRow(window);
        await closeCommandMenu(window);
        await button(window, "Cancel new keybinding").hover();
        await tooltip(window, "Cancel").waitFor();
      },
    },
    {
      id: "settings-keybindings-new-row-when-editor",
      rows: "SP-KB-99",
      place,
      reach: async (window) => {
        await openNewRow(window);
        await closeCommandMenu(window);
        await button(window, "Edit when clause for new keybinding").click();
        await window.getByRole("textbox", { name: "When expression" }).waitFor();
      },
    },
  ],
});
