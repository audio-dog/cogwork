// PROTOTYPE — throwaway. The states of the editor of one account on the Harnesses page of the Settings
// pages prototype (wayfinder ticket #1739): the header, the confirm dialogs, "Status", "Usage",
// "Display name", the accent colour and "Usage access". Delete this file with the settings-prototype
// files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=harnesses";
const resetCodex = "Reset Codex · Personal account settings to default";

const button = (window, name) => window.getByRole("button", { name, exact: true });
const selectAccount = (window, name) => button(window, `Select ${name}`).click({ position: { x: 6, y: 6 } });
const confirmDialog = (window, name) => window.getByRole("alertdialog", { name });

const park = (reach) => async (window) => {
  await reach(window);
  await window.mouse.move(0, 0);
};

const nameCodex = async (window) => {
  await window.getByRole("textbox", { name: "Display name" }).fill("Personal");
  await window.keyboard.press("Enter");
  await button(window, resetCodex).waitFor();
};

const openColorPopover = async (window, name) => {
  await button(window, name).click();
  await window.getByRole("slider", { name: "Accent color hue" }).waitFor();
};

const askToRemoveClaudeWork = async (window) => {
  await selectAccount(window, "Claude · Work");
  await button(window, "Delete account claude-work").click();
  await confirmDialog(window, "Remove the Claude · Work account?").waitFor();
};

const askToSignOutClaudeWork = async (window) => {
  await selectAccount(window, "Claude · Work");
  await button(window, "Sign out").click();
  await confirmDialog(window, "Sign out of Claude · Work?").waitFor();
};

prototypeStatesScenario({
  title:
    "Each state of the account editor of the Harnesses page of the Settings prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Harnesses", level: 1 }),
  states: [
    {
      id: "settings-harnesses-editor-claude",
      rows: "SP-HA-18, SP-HA-50, SP-HA-67, SP-HA-73, SP-HA-89, SP-HA-93, SP-HA-99, SP-HA-102, SP-HA-105, SP-HA-106",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude");
        await window.getByRole("heading", { name: "Claude", exact: true }).waitFor();
      }),
    },
    {
      id: "settings-harnesses-editor-claude-work",
      rows: "SP-HA-21, SP-HA-54, SP-HA-58, SP-HA-70, SP-HA-71, SP-HA-74, SP-HA-76, SP-HA-80, SP-HA-304",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude · Work");
        await button(window, "Delete account claude-work").waitFor();
      }),
    },
    {
      id: "settings-harnesses-editor-cursor",
      rows: "SP-HA-50, SP-HA-55, SP-HA-68, SP-HA-75, SP-HA-90, SP-HA-91, SP-HA-98, SP-HA-103, SP-HA-115, SP-HA-116",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Cursor");
        await button(window, "Sign in").waitFor();
      }),
    },
    {
      id: "settings-harnesses-editor-display-name-saved",
      rows: "SP-HA-22, SP-HA-54, SP-HA-57, SP-HA-78",
      place,
      reach: park(nameCodex),
    },
    {
      id: "settings-harnesses-reset-confirm-dialog",
      rows: "SP-HA-59, SP-HA-60, SP-HA-65",
      place,
      reach: park(async (window) => {
        await nameCodex(window);
        await button(window, resetCodex).click();
        await confirmDialog(window, "Reset the Codex · Personal account to its defaults?").waitFor();
      }),
    },
    {
      id: "settings-harnesses-remove-confirm-dialog",
      rows: "SP-HA-61, SP-HA-62, SP-HA-65",
      place,
      reach: park(askToRemoveClaudeWork),
    },
    {
      id: "settings-harnesses-after-remove",
      rows: "SP-HA-10, SP-HA-62",
      place,
      reach: park(async (window) => {
        await askToRemoveClaudeWork(window);
        await button(window, "Remove").click();
        await button(window, "Select Claude · Work").waitFor({ state: "detached" });
      }),
    },
    {
      id: "settings-harnesses-sign-out-confirm-dialog",
      rows: "SP-HA-63 to SP-HA-65",
      place,
      reach: park(askToSignOutClaudeWork),
    },
    {
      id: "settings-harnesses-after-sign-out",
      rows: "SP-HA-28, SP-HA-64, SP-HA-68, SP-HA-75, SP-HA-98, SP-HA-103, SP-HA-308",
      place,
      reach: park(async (window) => {
        await askToSignOutClaudeWork(window);
        await window.getByRole("alertdialog").getByRole("button", { name: "Sign out" }).click();
        await button(window, "Sign in").waitFor();
      }),
    },
    {
      id: "settings-harnesses-usage-access-off",
      rows: "SP-HA-32, SP-HA-75, SP-HA-91",
      place,
      reach: park(async (window) => {
        await window.getByRole("switch", { name: "Usage access for Codex" }).click();
        await window.getByText("Not known").waitFor();
      }),
    },
    {
      id: "settings-harnesses-accent-color-popover-no-color",
      rows: "SP-HA-79, SP-HA-81 to SP-HA-84, SP-HA-86",
      place,
      reach: park((window) => openColorPopover(window, "Add accent color for Codex")),
    },
    {
      id: "settings-harnesses-accent-color-hex-not-valid",
      rows: "SP-HA-84, SP-HA-86",
      place,
      reach: park(async (window) => {
        await openColorPopover(window, "Add accent color for Codex");
        await window.getByRole("textbox", { name: "Custom hex accent color" }).fill("#12");
        await window.getByRole("button", { name: "Add color", disabled: true }).waitFor();
      }),
    },
    {
      id: "settings-harnesses-accent-color-added",
      rows: "SP-HA-21, SP-HA-57, SP-HA-80, SP-HA-81, SP-HA-85 to SP-HA-87",
      place,
      reach: park(async (window) => {
        await openColorPopover(window, "Add accent color for Codex");
        await button(window, "Add color").click();
        await button(window, "Clear color").waitFor();
      }),
    },
    {
      id: "settings-harnesses-accent-color-popover-with-color",
      rows: "SP-HA-80 to SP-HA-85, SP-HA-87",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude · Work");
        await openColorPopover(window, "Change accent color for Claude · Work");
      }),
    },
  ],
});
