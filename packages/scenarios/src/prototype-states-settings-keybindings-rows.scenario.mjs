// PROTOTYPE — throwaway. The states of a row of the Keybindings page of the Settings pages prototype
// (wayfinder ticket #1739): the key, the recorder, the draft, the conflict, the row menu.
// Delete this file with the settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=keybindings";
const rowWithNoCondition = "Editor: Open Favorite";
const rowWithCondition = "Command Palette: Toggle";
// The harness gives the window the platform of macOS, where the main modifier key is Meta.
const chordWithNoRow = "Meta+Shift+K";
const chordOfThreeComposerRows = "Meta+Enter";

const button = (window, name) => window.getByRole("button", { name });
const keyButton = (window, label) => button(window, `Edit shortcut for ${label}`);
const keyField = (window, label) => window.getByRole("textbox", { name: `Keybinding for ${label}` });
const save = (window) => window.getByRole("button", { name: "Save", disabled: false });
const menuItem = (window, name) => window.getByRole("menuitem", { name });
const conflictWarning = (window, words) => window.getByLabel(words);
// The tooltip popup of Base UI has no role.
const tooltip = (window, words) => window.locator("[data-slot=tooltip-content]").filter({ hasText: words });
// A click can remove the control under the pointer. The row that comes below the pointer then gets
// its hover look late, so the picture is not the same on each run.
const movePointerAway = (window) =>
  window.getByRole("navigation", { name: "Settings sections" }).getByText("Agents", { exact: true }).hover();

const openRowMenu = (window, label) =>
  window.getByRole("button", { name: `Actions for ${label}`, exact: true }).click();

const startRecording = async (window, label) => {
  await keyButton(window, label).click();
  await window.getByPlaceholder("Press shortcut").waitFor();
};

const record = async (window, label, chord) => {
  await startRecording(window, label);
  await window.keyboard.press(chord);
  await save(window).waitFor();
};

const saveNewKey = async (window, label, chord) => {
  await record(window, label, chord);
  await save(window).click();
  await keyButton(window, label).waitFor();
};

const unassign = async (window, label) => {
  await openRowMenu(window, label);
  await menuItem(window, "Unassign").click();
  await keyButton(window, `${label}: Unassigned`).waitFor();
};

const openWhenEditor = async (window, label) => {
  await button(window, `Edit when clause for ${label}`).click();
  await window.getByRole("textbox", { name: "When expression" }).waitFor();
};

const closeWhenEditor = async (window) => {
  await window.keyboard.press("Escape");
  await window.getByRole("textbox", { name: "When expression" }).waitFor({ state: "hidden" });
};

const commandMenu = (window) => window.getByRole("dialog", { name: "Command" });

const openNewRow = async (window) => {
  await button(window, "Add keybinding").click();
  await commandMenu(window).waitFor();
};

const selectCommand = (window, command) => commandMenu(window).getByRole("option", { name: command }).click();

const recordInNewRow = async (window, label) => {
  await keyField(window, label).click();
  await window.keyboard.press(chordWithNoRow);
  await save(window).waitFor();
};

prototypeStatesScenario({
  title: "Each state of a row of the Keybindings page of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Navigation", level: 2 }),
  states: [
    {
      id: "settings-keybindings-row-hover",
      rows: "SP-KB-36, SP-KB-38",
      place,
      reach: async (window) => {
        await keyButton(window, rowWithNoCondition).hover();
        await button(window, `Actions for ${rowWithNoCondition}`).waitFor();
      },
    },
    {
      id: "settings-keybindings-row-title-tooltip",
      rows: "SP-KB-32",
      place,
      reach: async (window) => {
        await window.getByRole("heading", { name: rowWithNoCondition }).hover();
        await tooltip(window, "editor.openFavorite").waitFor();
      },
    },
    {
      id: "settings-keybindings-row-menu-default",
      rows: "SP-KB-36, SP-KB-60, SP-KB-62",
      place,
      reach: async (window) => {
        await openRowMenu(window, rowWithNoCondition);
        await menuItem(window, "Unassign").waitFor();
      },
    },
    {
      id: "settings-keybindings-row-menu-project",
      rows: "SP-KB-24, SP-KB-34, SP-KB-61, SP-KB-62, SP-KB-71, SP-KB-72, SP-KB-74",
      place,
      reach: async (window) => {
        await openRowMenu(window, "Run Script: Dev");
        await menuItem(window, "Remove").waitFor();
      },
    },
    {
      id: "settings-keybindings-row-recording",
      rows: "SP-KB-43",
      place,
      reach: (window) => startRecording(window, rowWithNoCondition),
    },
    {
      id: "settings-keybindings-row-draft",
      rows: "SP-KB-45, SP-KB-46, SP-KB-52, SP-KB-57",
      place,
      reach: (window) => record(window, rowWithNoCondition, chordWithNoRow),
    },
    {
      id: "settings-keybindings-row-draft-when-only",
      rows: "SP-KB-52, SP-KB-58, SP-KB-76, SP-KB-78",
      place,
      reach: async (window) => {
        await openWhenEditor(window, rowWithNoCondition);
        await window.getByRole("button", { name: "Condition", exact: true }).first().click();
        await closeWhenEditor(window);
        await movePointerAway(window);
        await keyField(window, rowWithNoCondition).waitFor();
      },
    },
    {
      id: "settings-keybindings-row-draft-conflict",
      rows: "SP-KB-66, SP-KB-67, SP-KB-69",
      place,
      reach: async (window) => {
        await record(window, rowWithNoCondition, chordOfThreeComposerRows);
        await conflictWarning(window, /^Conflicts with Composer/).waitFor();
      },
    },
    {
      id: "settings-keybindings-row-draft-conflict-tooltip",
      rows: "SP-KB-68",
      place,
      reach: async (window) => {
        await record(window, rowWithNoCondition, chordOfThreeComposerRows);
        await conflictWarning(window, /^Conflicts with Composer/).hover();
        await tooltip(window, "The most recent matching binding wins").waitFor();
      },
    },
    {
      id: "settings-keybindings-row-conflict-with-more-than-three-tooltip",
      rows: "SP-KB-68",
      place,
      reach: async (window) => {
        await saveNewKey(window, rowWithNoCondition, chordOfThreeComposerRows);
        await record(window, "Right Panel: Toggle:", chordOfThreeComposerRows);
        await conflictWarning(window, /and more\.$/).hover();
        await tooltip(window, "and more.").waitFor();
      },
    },
    {
      id: "settings-keybindings-row-default-conflict-tooltip",
      rows: "SP-KB-68, SP-KB-70",
      place,
      reach: async (window) => {
        await conflictWarning(window, "Conflicts with Terminal: Next.").hover();
        await tooltip(window, "Conflicts with Terminal: Next.").waitFor();
      },
    },
    {
      id: "settings-keybindings-row-custom",
      rows: "SP-KB-33, SP-KB-57, SP-KB-116",
      place,
      reach: async (window) => {
        await saveNewKey(window, rowWithNoCondition, chordWithNoRow);
        await movePointerAway(window);
        await window.getByText("Custom", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-keybindings-row-menu-custom",
      rows: "SP-KB-59, SP-KB-61, SP-KB-62",
      place,
      reach: async (window) => {
        await saveNewKey(window, rowWithNoCondition, chordWithNoRow);
        await openRowMenu(window, rowWithNoCondition);
        await menuItem(window, "Reset to default").waitFor();
      },
    },
    {
      id: "settings-keybindings-row-menu-custom-of-command-with-no-default",
      rows: "SP-KB-62, SP-KB-108, SP-KB-111",
      place,
      reach: async (window) => {
        await openNewRow(window);
        await selectCommand(window, /^Thread: Stop/);
        await recordInNewRow(window, "Thread: Stop");
        await save(window).click();
        await openRowMenu(window, "Thread: Stop");
        await menuItem(window, "Remove").waitFor();
      },
    },
    {
      id: "settings-keybindings-row-with-condition-false",
      rows: "SP-KB-329",
      place,
      reach: async (window) => {
        await openNewRow(window);
        await window.keyboard.press("Escape");
        await openWhenEditor(window, "new keybinding");
        await window.getByRole("textbox", { name: "When expression" }).fill("false");
        await closeWhenEditor(window);
        await window.getByRole("combobox", { name: "Command" }).click();
        await selectCommand(window, /^Editor: Open Favorite/);
        await recordInNewRow(window, rowWithNoCondition);
        await save(window).click();
        await movePointerAway(window);
        await window.getByText("Custom", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-keybindings-row-key-not-a-chord",
      rows: "SP-KB-42, SP-KB-56",
      place,
      reach: async (window) => {
        await startRecording(window, rowWithNoCondition);
        await keyField(window, rowWithNoCondition).fill("nope");
        await save(window).click();
        await movePointerAway(window);
        await keyButton(window, `${rowWithNoCondition}: Unassigned`).waitFor();
      },
    },
    {
      id: "settings-keybindings-row-unassigned",
      rows: "SP-KB-33, SP-KB-60, SP-KB-63, SP-KB-64",
      place,
      reach: async (window) => {
        await unassign(window, rowWithCondition);
        await movePointerAway(window);
        await keyButton(window, `${rowWithCondition}: Unassigned`).waitFor();
      },
    },
    {
      id: "settings-keybindings-row-menu-unassigned",
      rows: "SP-KB-59, SP-KB-62",
      place,
      reach: async (window) => {
        await unassign(window, rowWithCondition);
        await openRowMenu(window, rowWithCondition);
        await menuItem(window, "Reset to default").waitFor();
      },
    },
    {
      id: "settings-keybindings-row-unassigned-recording",
      rows: "SP-KB-65, SP-KB-322",
      place,
      reach: async (window) => {
        await unassign(window, rowWithCondition);
        await startRecording(window, rowWithCondition);
      },
    },
    {
      id: "settings-keybindings-row-unassigned-draft",
      rows: "SP-KB-65, SP-KB-322",
      place,
      reach: async (window) => {
        await unassign(window, rowWithCondition);
        await record(window, rowWithCondition, chordWithNoRow);
      },
    },
    {
      id: "settings-keybindings-row-narrow",
      rows: "SP-KB-36, SP-KB-52, SP-KB-57",
      place,
      viewport: { width: 420, height: 1000 },
      reach: async (window) => {
        await record(window, rowWithNoCondition, chordWithNoRow);
        await keyField(window, rowWithNoCondition).hover();
        await save(window).waitFor();
      },
    },
  ],
});
