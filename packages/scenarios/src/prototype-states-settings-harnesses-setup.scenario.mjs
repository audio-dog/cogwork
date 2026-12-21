// PROTOTYPE — throwaway. The states of the sections "Setup", "Runtime" and "Environment" of the account
// editor on the Harnesses page of the Settings pages prototype (wayfinder ticket #1739): the sign-in,
// the Cursor key, the runtime fields and the variables. Delete this file with the settings-prototype
// files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=harnesses";
const codexPasteLabel = "If the final localhost page does not load, paste its full URL here.";

const button = (window, name) => window.getByRole("button", { name, exact: true });
const tooltip = (window, text) => window.locator("[data-slot=tooltip-content]", { hasText: text });
const selectAccount = (window, name) => button(window, `Select ${name}`).click({ position: { x: 6, y: 6 } });
const leaveField = (window) => window.getByRole("heading", { name: "Environment" }).click();
const secretsNote = (window) => window.getByText("Sensitive values are stored separately");

const park = (reach) => async (window) => {
  await reach(window);
  await window.mouse.move(0, 0);
};

const still = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  await locator.waitFor();
};

const startSignIn = async (window, account, start) => {
  await selectAccount(window, account);
  await button(window, start).click();
  await window.getByText("Finish signing in in your browser.").waitFor();
};

const addVariable = async (window) => {
  await button(window, "Add variable").click();
  await still(secretsNote(window));
};

prototypeStatesScenario({
  title:
    "Each state of the setup of an account on the Harnesses page of the Settings prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Harnesses", level: 1 }),
  states: [
    {
      id: "settings-harnesses-sign-in-waiting-codex",
      rows: "SP-HA-101, SP-HA-107 to SP-HA-109, SP-HA-111, SP-HA-112",
      place,
      reach: park((window) => startSignIn(window, "Codex", "Change account")),
    },
    {
      id: "settings-harnesses-sign-in-waiting-claude",
      rows: "SP-HA-101, SP-HA-107 to SP-HA-110, SP-HA-112",
      place,
      reach: park((window) => startSignIn(window, "Claude", "Change account")),
    },
    {
      id: "settings-harnesses-sign-in-waiting-cursor",
      rows: "SP-HA-101, SP-HA-107 to SP-HA-109, SP-HA-113",
      place,
      reach: park((window) => startSignIn(window, "Cursor", "Sign in")),
    },
    {
      id: "settings-harnesses-sign-in-again-waiting",
      rows: "SP-HA-71, SP-HA-101, SP-HA-110, SP-HA-307",
      place,
      reach: park((window) => startSignIn(window, "Claude · Work", "Sign in again")),
    },
    {
      id: "settings-harnesses-sign-in-again-completed",
      rows: "SP-HA-71, SP-HA-114",
      place,
      reach: park(async (window) => {
        await startSignIn(window, "Claude · Work", "Sign in again");
        await button(window, "Open browser").click();
        await button(window, "Sign in again").waitFor({ state: "detached" });
      }),
    },
    {
      id: "settings-harnesses-sign-in-paste-form-filled",
      rows: "SP-HA-111, SP-HA-112",
      place,
      reach: park(async (window) => {
        await startSignIn(window, "Codex", "Change account");
        await window.getByLabel(codexPasteLabel).fill("http://localhost:1455/auth/callback?code=abc");
        await window.getByRole("button", { name: "Continue", disabled: false }).waitFor();
      }),
    },
    {
      id: "settings-harnesses-sign-in-cancelled",
      rows: "SP-HA-98, SP-HA-104, SP-HA-109",
      place,
      reach: park(async (window) => {
        await startSignIn(window, "Cursor", "Sign in");
        await button(window, "Cancel sign-in").click();
        await button(window, "Retry sign-in").waitFor();
      }),
    },
    {
      id: "settings-harnesses-sign-in-completed-cursor",
      rows: "SP-HA-30, SP-HA-67, SP-HA-99, SP-HA-105, SP-HA-106, SP-HA-114",
      place,
      reach: park(async (window) => {
        await startSignIn(window, "Cursor", "Sign in");
        await button(window, "Open browser").click();
        await button(window, "Change account").waitFor();
      }),
    },
    {
      id: "settings-harnesses-sign-in-method-select-open",
      rows: "SP-HA-102",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude");
        await window.getByRole("combobox", { name: "Sign-in method" }).click();
        await window.getByRole("option", { name: "Anthropic Console" }).waitFor();
      }),
    },
    {
      id: "settings-harnesses-cursor-api-key-saved",
      rows: "SP-HA-29, SP-HA-68, SP-HA-116 to SP-HA-119",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Cursor");
        await window.getByLabel("Cursor API key").fill("key_0123456789");
        await leaveField(window);
        await button(window, "Clear Cursor API key").waitFor();
      }),
    },
    {
      id: "settings-harnesses-runtime-codex",
      rows: "SP-HA-120 to SP-HA-122, SP-HA-124, SP-HA-130, SP-HA-132 to SP-HA-134, SP-HA-143",
      place,
      reach: (window) => still(button(window, "Add variable")),
    },
    {
      id: "settings-harnesses-runtime-claude",
      rows: "SP-HA-120, SP-HA-121, SP-HA-123, SP-HA-125, SP-HA-126, SP-HA-128, SP-HA-129, SP-HA-131",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude");
        await still(window.getByLabel("Auto-compact after"));
      }),
    },
    {
      id: "settings-harnesses-runtime-claude-work",
      rows: "SP-HA-125",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude · Work");
        await still(window.getByLabel("Auto-compact after"));
      }),
    },
    {
      id: "settings-harnesses-custom-binary-path",
      rows: "SP-HA-57, SP-HA-96, SP-HA-121, SP-HA-122",
      place,
      reach: park(async (window) => {
        await window.getByLabel("Binary path").fill("/opt/homebrew/bin/codex");
        await window.keyboard.press("Enter");
        await window.getByText("Uses the custom binary path below. Installation keeps that path.").waitFor();
      }),
    },
    {
      id: "settings-harnesses-auto-compact-not-valid",
      rows: "SP-HA-126, SP-HA-127",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude");
        await window.getByLabel("Auto-compact after").fill("5");
        await window.keyboard.press("Enter");
        await still(window.getByLabel("Launch arguments"));
        await window.getByText("Enter a valid value. It was not saved.").waitFor();
      }),
    },
    {
      id: "settings-harnesses-account-idle-compaction-select-open",
      rows: "SP-HA-128, SP-HA-129",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude");
        await window.getByRole("combobox", { name: "Compact idle threads" }).first().click();
        await window.getByRole("option", { name: "Use default" }).waitFor();
      }),
    },
    {
      id: "settings-harnesses-environment-plain-variable",
      rows: "SP-HA-133, SP-HA-135 to SP-HA-138, SP-HA-140, SP-HA-141, SP-HA-144",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude · Work");
        await still(secretsNote(window));
      }),
    },
    {
      id: "settings-harnesses-environment-plain-text-tooltip",
      rows: "SP-HA-140",
      place,
      reach: async (window) => {
        await selectAccount(window, "Claude · Work");
        await button(window, "Mark environment variable ANTHROPIC_BASE_URL as sensitive").hover();
        await tooltip(window, "Plain text").waitFor();
      },
    },
    {
      id: "settings-harnesses-environment-saved-secret",
      rows: "SP-HA-139, SP-HA-140, SP-HA-142, SP-HA-309",
      place,
      reach: park(async (window) => {
        await selectAccount(window, "Claude · Work");
        await button(window, "Mark environment variable ANTHROPIC_BASE_URL as sensitive").click();
        await still(window.getByText("Enter a new value to rename a saved one or make it plain text."));
      }),
    },
    {
      id: "settings-harnesses-environment-new-variable",
      rows: "SP-HA-134 to SP-HA-137, SP-HA-139 to SP-HA-141",
      place,
      reach: park(addVariable),
    },
    {
      id: "settings-harnesses-environment-name-not-valid",
      rows: "SP-HA-136, SP-HA-137",
      place,
      reach: park(async (window) => {
        await addVariable(window);
        await window.getByRole("textbox", { name: "Environment variable name 1" }).fill("1BAD-NAME");
        await leaveField(window);
        await button(window, "Remove environment variable 1BAD-NAME").waitFor();
      }),
    },
    {
      id: "settings-harnesses-environment-lock-tooltip",
      rows: "SP-HA-140",
      place,
      reach: async (window) => {
        await addVariable(window);
        await button(window, "Mark environment variable 1 as sensitive").hover();
        await tooltip(window, "Sensitive, stored separately").waitFor();
      },
    },
  ],
});
