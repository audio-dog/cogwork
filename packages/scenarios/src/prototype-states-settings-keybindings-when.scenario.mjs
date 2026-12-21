// PROTOTYPE — throwaway. The states of the "When" editor of the Keybindings page of the Settings pages
// prototype (wayfinder ticket #1739).
// Delete this file with the settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=keybindings";
const rowWithNoCondition = "Editor: Open Favorite";
const rowWithOneCondition = "Command Palette: Toggle";
const rowWithOneGroup = "Right Panel: New";
const rowWithGroupsInAGroup = "Queue: Send First Queued Message";
const viewportForTheTallEditor = { width: 1440, height: 1600 };

const editor = (window) => window.getByRole("dialog").filter({ hasText: "When" });
const expression = (window) => window.getByRole("textbox", { name: "When expression" });
const editorButton = (window, name) => editor(window).getByRole("button", { name, exact: true });
// The tooltip popup of Base UI has no role.
const tooltip = (window, words) => window.locator("[data-slot=tooltip-content]").filter({ hasText: words });

const openEditor = async (window, label) => {
  await window
    .getByRole("button", { name: `Edit when clause for ${label}` })
    .first()
    .click();
  await expression(window).waitFor();
};

const openEditorWith = async (window, text) => {
  await openEditor(window, rowWithNoCondition);
  await expression(window).fill(text);
};

const hoverRemoveButton = async (window, label, name) => {
  await openEditor(window, label);
  await editorButton(window, name).first().hover();
  await tooltip(window, name).waitFor();
};

prototypeStatesScenario({
  title: 'Each state of the "When" editor of the Settings pages prototype shows with no error',
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Navigation", level: 2 }),
  states: [
    {
      id: "settings-keybindings-when-editor-no-condition",
      rows: "SP-KB-78 to SP-KB-82, SP-KB-89",
      place,
      reach: (window) => openEditor(window, rowWithNoCondition),
    },
    {
      id: "settings-keybindings-when-editor-one-condition",
      rows: "SP-KB-78 to SP-KB-82, SP-KB-90 to SP-KB-93",
      place,
      reach: (window) => openEditor(window, rowWithOneCondition),
    },
    {
      id: "settings-keybindings-when-editor-group",
      rows: "SP-KB-93, SP-KB-94",
      place,
      reach: (window) => openEditor(window, rowWithOneGroup),
    },
    {
      id: "settings-keybindings-when-editor-groups-in-a-group",
      rows: "SP-KB-77, SP-KB-94",
      place,
      viewport: viewportForTheTallEditor,
      reach: (window) => openEditor(window, rowWithGroupsInAGroup),
    },
    {
      id: "settings-keybindings-when-editor-negated-group",
      rows: "SP-KB-95, SP-KB-324",
      place,
      reach: async (window) => {
        await openEditorWith(window, "!(terminalFocus || composerFocus)");
        await editorButton(window, "Negate group").waitFor();
      },
    },
    {
      id: "settings-keybindings-when-editor-negated-condition-in-a-negated-group",
      rows: "SP-KB-324",
      place,
      reach: async (window) => {
        await openEditorWith(window, "!!terminalFocus");
        await editorButton(window, "Negate group").waitFor();
      },
    },
    {
      id: "settings-keybindings-when-editor-condition-added",
      rows: "SP-KB-76, SP-KB-78, SP-KB-80",
      place,
      reach: async (window) => {
        await openEditor(window, rowWithOneCondition);
        await editorButton(window, "Condition").click();
        await editorButton(window, "Remove condition").first().waitFor();
      },
    },
    {
      id: "settings-keybindings-when-editor-group-added",
      rows: "SP-KB-78, SP-KB-81",
      place,
      reach: async (window) => {
        await openEditor(window, rowWithNoCondition);
        await editorButton(window, "Group").first().click();
        await editorButton(window, "Remove condition").first().waitFor();
      },
    },
    {
      id: "settings-keybindings-when-editor-error",
      rows: "SP-KB-57, SP-KB-84, SP-KB-85",
      place,
      reach: async (window) => {
        await openEditorWith(window, "terminalFocus");
        await expression(window).fill("terminalFocus &&");
        await editor(window).getByText("Fix the expression above to continue editing visually.").waitFor();
      },
    },
    {
      id: "settings-keybindings-when-editor-unknown-condition",
      rows: "SP-KB-87, SP-KB-92",
      place,
      reach: async (window) => {
        await openEditorWith(window, "fooBar");
        await editor(window).getByLabel("Unknown condition: fooBar").first().waitFor();
      },
    },
    {
      id: "settings-keybindings-when-editor-unknown-condition-tooltip",
      rows: "SP-KB-88",
      place,
      reach: async (window) => {
        await openEditorWith(window, "fooBar");
        await editor(window).getByLabel("Unknown condition: fooBar").first().hover();
        await tooltip(window, "Cogwork does not recognize this condition yet.").waitFor();
      },
    },
    {
      id: "settings-keybindings-when-editor-condition-select-open",
      rows: "SP-KB-92, SP-KB-96",
      place,
      reach: async (window) => {
        await openEditor(window, rowWithOneCondition);
        await editor(window).getByRole("combobox").click();
        await window.getByRole("option", { name: "usagePageOpen" }).waitFor();
      },
    },
    {
      id: "settings-keybindings-when-editor-operator-select-open",
      rows: "SP-KB-94",
      place,
      reach: async (window) => {
        await openEditor(window, rowWithOneGroup);
        await editor(window).getByRole("combobox").first().click();
        await window.getByRole("option", { name: "or" }).waitFor();
      },
    },
    {
      id: "settings-keybindings-when-editor-clear-all-tooltip",
      rows: "SP-KB-93",
      place,
      reach: (window) => hoverRemoveButton(window, rowWithOneCondition, "Clear all conditions"),
    },
    {
      id: "settings-keybindings-when-editor-remove-condition-tooltip",
      rows: "SP-KB-93",
      place,
      reach: (window) => hoverRemoveButton(window, rowWithOneGroup, "Remove condition"),
    },
    {
      id: "settings-keybindings-when-editor-remove-group-tooltip",
      rows: "SP-KB-93",
      place,
      viewport: viewportForTheTallEditor,
      reach: (window) => hoverRemoveButton(window, rowWithGroupsInAGroup, "Remove group and its conditions"),
    },
    {
      id: "settings-keybindings-when-editor-narrow",
      rows: "SP-KB-78",
      place,
      viewport: { width: 500, height: 1000 },
      reach: (window) => openEditor(window, rowWithOneGroup),
    },
  ],
});
