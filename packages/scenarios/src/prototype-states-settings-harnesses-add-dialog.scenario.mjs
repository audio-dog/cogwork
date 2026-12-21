// PROTOTYPE — throwaway. The states of the dialog "Add account" on the Harnesses page of the Settings
// pages prototype (wayfinder ticket #1739), and the account that it makes. Delete this file with the
// settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=harnesses";

const dialog = (window) => window.getByRole("dialog", { name: "Add account" });
const inDialog = (window, name) => dialog(window).getByRole("button", { name, exact: true });

const park = (reach) => async (window) => {
  await reach(window);
  await window.mouse.move(0, 0);
};

const open = async (window) => {
  await window.getByRole("button", { name: "Add account", exact: true }).first().click();
  await dialog(window).waitFor();
};

const pickHarness = async (window, harness) => {
  await open(window);
  await dialog(window).getByRole("radio", { name: harness }).click();
  await inDialog(window, "Next").waitFor();
};

const toIdentityOfCodex = async (window) => {
  await open(window);
  await inDialog(window, "Configure manually").click();
  await dialog(window).getByLabel("Label").waitFor();
};

const toConfig = async (window, harness) => {
  await pickHarness(window, harness);
  await inDialog(window, "Next").click();
  await inDialog(window, "Next").click();
  await inDialog(window, "Add account").waitFor();
};

const toSignInStepOfCodex = async (window) => {
  await open(window);
  await inDialog(window, "Sign in to Codex").click();
  await inDialog(window, "Skip for now").waitFor();
};

const toWaitingSignIn = async (window) => {
  await toSignInStepOfCodex(window);
  await inDialog(window, "Sign in").click();
  await dialog(window).getByText("Finish signing in in your browser.").waitFor();
};

const addAccount = async (window) => {
  await inDialog(window, "Add account").click();
  await dialog(window).waitFor({ state: "hidden" });
};

prototypeStatesScenario({
  title:
    "Each state of the dialog Add account of the Harnesses page of the Settings prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Harnesses", level: 1 }),
  states: [
    {
      id: "settings-harnesses-add-dialog-harness-codex",
      rows: "SP-HA-183 to SP-HA-192",
      place,
      reach: park(open),
    },
    {
      id: "settings-harnesses-add-dialog-harness-claude",
      rows: "SP-HA-189, SP-HA-190, SP-HA-193",
      place,
      reach: park((window) => pickHarness(window, "Claude")),
    },
    {
      id: "settings-harnesses-add-dialog-identity",
      rows: "SP-HA-184 to SP-HA-186, SP-HA-194 to SP-HA-197",
      place,
      reach: park(toIdentityOfCodex),
    },
    {
      id: "settings-harnesses-add-dialog-identity-accent-color-popover",
      rows: "SP-HA-195",
      place,
      reach: park(async (window) => {
        await toIdentityOfCodex(window);
        await inDialog(window, "Add accent color for Account 2").click();
        await window.getByRole("slider", { name: "Accent color hue" }).waitFor();
      }),
    },
    {
      id: "settings-harnesses-add-dialog-config-codex",
      rows: "SP-HA-186, SP-HA-196, SP-HA-198, SP-HA-201",
      place,
      reach: park(async (window) => {
        await toIdentityOfCodex(window);
        await inDialog(window, "Next").click();
        await inDialog(window, "Add account").waitFor();
      }),
    },
    {
      id: "settings-harnesses-add-dialog-config-claude",
      rows: "SP-HA-199, SP-HA-201",
      place,
      reach: park((window) => toConfig(window, "Claude")),
    },
    {
      id: "settings-harnesses-add-dialog-config-claude-not-valid",
      rows: "SP-HA-199, SP-HA-311",
      place,
      reach: park(async (window) => {
        await toConfig(window, "Claude");
        await dialog(window).getByLabel("Auto-compact after").fill("5");
        await window.keyboard.press("Enter");
        await dialog(window).getByText("Enter a valid value. It was not saved.").waitFor();
      }),
    },
    {
      id: "settings-harnesses-add-dialog-config-cursor",
      rows: "SP-HA-200, SP-HA-202, SP-HA-203",
      place,
      reach: park((window) => toConfig(window, "Cursor")),
    },
    {
      id: "settings-harnesses-add-dialog-sign-in-step",
      rows: "SP-HA-192, SP-HA-206, SP-HA-207",
      place,
      reach: park(toSignInStepOfCodex),
    },
    {
      id: "settings-harnesses-add-dialog-sign-in-step-waiting",
      rows: "SP-HA-206, SP-HA-207",
      place,
      reach: park(toWaitingSignIn),
    },
    {
      id: "settings-harnesses-add-dialog-sign-in-step-done",
      rows: "SP-HA-208",
      place,
      reach: park(async (window) => {
        await toWaitingSignIn(window);
        await inDialog(window, "Open browser").click();
        await inDialog(window, "Done").waitFor();
      }),
    },
    {
      id: "settings-harnesses-add-dialog-sign-in-step-cursor",
      rows: "SP-HA-203, SP-HA-206",
      place,
      reach: park(async (window) => {
        await toConfig(window, "Cursor");
        await inDialog(window, "Add account").click();
        await inDialog(window, "Skip for now").waitFor();
      }),
    },
    {
      id: "settings-harnesses-account-added-codex",
      rows: "SP-HA-23, SP-HA-40, SP-HA-124, SP-HA-204, SP-HA-205, SP-HA-207",
      place,
      reach: park(async (window) => {
        await toSignInStepOfCodex(window);
        await inDialog(window, "Skip for now").click();
        await dialog(window).waitFor({ state: "hidden" });
      }),
    },
    {
      id: "settings-harnesses-account-added-claude",
      rows: "SP-HA-17, SP-HA-23, SP-HA-40, SP-HA-58, SP-HA-201, SP-HA-204, SP-HA-205, SP-HA-310",
      place,
      reach: park(async (window) => {
        await toConfig(window, "Claude");
        await addAccount(window);
      }),
    },
    {
      id: "settings-harnesses-account-added-cursor-with-key",
      rows: "SP-HA-29, SP-HA-118, SP-HA-119, SP-HA-202, SP-HA-205",
      place,
      reach: park(async (window) => {
        await toConfig(window, "Cursor");
        await dialog(window).getByLabel("Cursor API key").fill("key_0123456789");
        await addAccount(window);
      }),
    },
    {
      id: "settings-harnesses-add-dialog-window-below-40rem",
      rows: "SP-HA-185, SP-HA-189",
      place,
      viewport: { width: 600, height: 1000 },
      reach: park(open),
    },
  ],
});
