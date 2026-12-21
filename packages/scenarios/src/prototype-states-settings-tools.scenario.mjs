// PROTOTYPE — throwaway. The states of the Tools page of the Settings pages prototype (wayfinder ticket
// #1739): the MCP servers, a server row and its actions, "Found in your agents".
// Delete this file with the settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=tools";
const cogwork = `${place}&project=prj_cogwork`;
const docsSite = `${place}&project=prj_docs`;
const billingApi = `${place}&project=prj_billing`;
const projectLevelReason =
  "MCP servers apply to all projects. Select All projects to add, edit or remove them.";
const serversAfterLinear = ["sentry", "context7", "github", "playwright", "postgres"];

const button = (window, name) => window.getByRole("button", { name });
const heading = (window, name) => window.getByRole("heading", { name });
const serverSwitch = (window, server) => window.getByRole("switch", { name: `Use ${server}` });
const resetButton = (window, server) => button(window, `Reset Use ${server} to default`);
const shownText = (window, text) => window.getByText(text, { exact: true }).filter({ visible: true });
const lockedControls = (window) => window.getByRole("group", { name: projectLevelReason });
// The tooltip popup of Base UI has no role.
const tooltip = (window, words) => window.locator("[data-slot=tooltip-content]").filter({ hasText: words });
// A click can remove the control under the pointer. The row that comes below the pointer then gets
// its hover look late, so the picture is not the same on each run.
const movePointerAway = (window) =>
  window.getByRole("navigation", { name: "Settings sections" }).getByText("Agents", { exact: true }).hover();

const hoverForTooltip = async (window, target, words) => {
  await target.hover();
  await tooltip(window, words).waitFor();
};

const hoverNote = (label, detail) => (window) => hoverForTooltip(window, shownText(window, label), detail);

const openMoreMenu = async (window, server) => {
  await button(window, `More for ${server}`).click();
  await window.getByRole("menuitem", { name: "Remove" }).waitFor();
};

const openRemoveConfirmation = async (window, server) => {
  await openMoreMenu(window, server);
  await window.getByRole("menuitem", { name: "Remove" }).click();
  await window.getByRole("alertdialog", { name: `Remove ${server}?` }).waitFor();
};

const remove = async (window, server) => {
  await openRemoveConfirmation(window, server);
  await window.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await button(window, `More for ${server}`).waitFor({ state: "hidden" });
};

const removeEach = async (window, servers) => {
  for (const server of servers) await remove(window, server);
};

const openAgentFilter = async (window) => {
  await window.getByRole("combobox", { name: "Show servers from" }).click();
  await window.getByRole("option", { name: "Cursor" }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the Tools page of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "MCP servers", level: 2 }),
  states: [
    {
      id: "settings-tools",
      rows: "SP-TO-1 to SP-TO-4, SP-TO-8 to SP-TO-28, SP-TO-30, SP-TO-32, SP-TO-34, SP-TO-35, SP-TO-89, SP-TO-90, SP-TO-92, SP-TO-95 to SP-TO-101, SP-TO-103, SP-TO-105, SP-TO-106, SP-D20",
      place,
    },
    {
      id: "settings-tools-project-with-project-file",
      rows: "SP-TO-2, SP-TO-5, SP-TO-6, SP-TO-31, SP-TO-33, SP-TO-37, SP-TO-102",
      place: cogwork,
    },
    { id: "settings-tools-project-with-server-off", rows: "SP-TO-31, SP-TO-32", place: docsSite },
    { id: "settings-tools-project-with-server-on", rows: "SP-TO-29, SP-TO-31, SP-TO-32", place: billingApi },
    {
      id: "settings-tools-narrow",
      rows: "SP-TO-8, SP-TO-18, SP-TO-95",
      place,
      viewport: { width: 900, height: 1500 },
    },
    {
      id: "settings-tools-sidebar-search-entries",
      rows: "SP-TO-7, SP-TO-91",
      place,
      reach: async (window) => {
        await window.getByRole("combobox", { name: "Search settings" }).fill("mcp");
        await window.getByRole("option", { name: /Found in your agents/ }).waitFor();
      },
    },
    {
      id: "settings-tools-jump-to-found-in-your-agents",
      rows: "SP-TO-7, SP-TO-91",
      place: `${place}&jump=agent-mcp-servers`,
      viewport: { width: 1440, height: 600 },
      reach: async (window) => {
        await heading(window, "Found in your agents").scrollIntoViewIfNeeded();
        await heading(window, "Found in your agents").waitFor();
      },
    },
    {
      id: "settings-tools-note-turned-off-tooltip",
      rows: "SP-TO-18, SP-TO-19",
      place,
      reach: hoverNote("Turned off", "Turned off in settings."),
    },
    {
      id: "settings-tools-note-local-tooltip",
      rows: "SP-TO-18, SP-TO-20",
      place,
      reach: hoverNote("Local", "Runs on this machine; agents start it themselves."),
    },
    {
      id: "settings-tools-note-unreachable-tooltip",
      rows: "SP-TO-18, SP-TO-21",
      place,
      reach: hoverNote("Unreachable", "Couldn't reach it to check for a sign-in."),
    },
    {
      id: "settings-tools-note-uses-headers-tooltip",
      rows: "SP-TO-18, SP-TO-22",
      place,
      reach: hoverNote("Uses headers", "Uses the headers set here. Every agent gets it."),
    },
    {
      id: "settings-tools-note-no-sign-in-tooltip",
      rows: "SP-TO-18, SP-TO-23",
      place,
      reach: hoverNote("No sign-in", "Needs no sign-in. Every agent gets it."),
    },
    {
      id: "settings-tools-address-tooltip",
      rows: "SP-TO-17",
      place,
      reach: hoverNote("https://mcp.sentry.dev/mcp", "https://mcp.sentry.dev/mcp"),
    },
    {
      id: "settings-tools-reset-tooltip",
      rows: "SP-TO-32",
      place,
      reach: (window) => hoverForTooltip(window, resetButton(window, "postgres"), "Reset to default"),
    },
    {
      id: "settings-tools-reset-tooltip-project",
      rows: "SP-TO-32",
      place: docsSite,
      reach: (window) =>
        hoverForTooltip(window, resetButton(window, "playwright"), "Reset to inherited value"),
    },
    {
      id: "settings-tools-add-server-locked-tooltip",
      rows: "SP-TO-5",
      place: cogwork,
      reach: (window) => hoverForTooltip(window, lockedControls(window).first(), projectLevelReason),
    },
    {
      id: "settings-tools-more-locked-tooltip",
      rows: "SP-TO-37",
      place: cogwork,
      reach: (window) => hoverForTooltip(window, lockedControls(window).nth(1), projectLevelReason),
    },
    {
      id: "settings-tools-found-add-locked-tooltip",
      rows: "SP-TO-102",
      place: cogwork,
      reach: (window) => hoverForTooltip(window, lockedControls(window).last(), projectLevelReason),
    },
    {
      id: "settings-tools-checked-again",
      rows: "SP-TO-10, SP-TO-26",
      place,
      reach: async (window) => {
        await button(window, "Check sentry again").click();
        await button(window, "Check sentry again").waitFor({ state: "hidden" });
        await movePointerAway(window);
        await heading(window, "Other servers").waitFor();
      },
    },
    {
      id: "settings-tools-server-turned-off",
      rows: "SP-TO-13, SP-TO-19, SP-TO-28, SP-TO-32",
      place,
      reach: async (window) => {
        await serverSwitch(window, "context7").click();
        await movePointerAway(window);
        await resetButton(window, "context7").waitFor();
      },
    },
    {
      id: "settings-tools-server-turned-on",
      rows: "SP-TO-20, SP-TO-28, SP-TO-32",
      place,
      reach: async (window) => {
        await serverSwitch(window, "postgres").click();
        await window.getByRole("switch", { name: "Use postgres", checked: true }).waitFor();
      },
    },
    {
      id: "settings-tools-no-group-headings",
      rows: "SP-TO-11, SP-TO-12",
      place,
      reach: async (window) => {
        await serverSwitch(window, "linear").click();
        await movePointerAway(window);
        await heading(window, "Other servers").waitFor({ state: "hidden" });
        await resetButton(window, "linear").waitFor();
      },
    },
    {
      id: "settings-tools-project-file-value-replaced",
      rows: "SP-TO-33",
      place: cogwork,
      reach: async (window) => {
        await serverSwitch(window, "sentry").click();
        await movePointerAway(window);
        await resetButton(window, "sentry").waitFor();
      },
    },
    {
      id: "settings-tools-more-menu",
      rows: "SP-TO-35, SP-TO-36, SP-TO-38, SP-TO-39",
      place,
      reach: (window) => openMoreMenu(window, "linear"),
    },
    {
      id: "settings-tools-remove-confirmation",
      rows: "SP-TO-40 to SP-TO-44",
      place,
      reach: (window) => openRemoveConfirmation(window, "linear"),
    },
    {
      id: "settings-tools-only-needs-sign-in-group",
      rows: "SP-TO-12, SP-TO-44",
      place,
      reach: async (window) => {
        await removeEach(window, serversAfterLinear);
        await movePointerAway(window);
        await heading(window, "Needs sign-in").waitFor();
      },
    },
    {
      id: "settings-tools-no-servers",
      rows: "SP-TO-44, SP-TO-45",
      place,
      reach: async (window) => {
        await removeEach(window, ["linear", ...serversAfterLinear]);
        await movePointerAway(window);
        await window.getByText("No MCP servers", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-tools-found-filter-menu",
      rows: "SP-TO-92 to SP-TO-94",
      place,
      reach: openAgentFilter,
    },
    {
      id: "settings-tools-found-filter-one-agent",
      rows: "SP-TO-92, SP-TO-94",
      place,
      reach: async (window) => {
        await openAgentFilter(window);
        await window.getByRole("option", { name: "Codex" }).click();
        await movePointerAway(window);
        await shownText(window, "Figma Dev Mode").waitFor({ state: "hidden" });
        await window
          .getByRole("combobox", { name: "Show servers from" })
          .filter({ hasText: "Codex" })
          .waitFor();
      },
    },
    {
      id: "settings-tools-found-from-tooltip",
      rows: "SP-TO-106, SP-TO-107",
      place,
      reach: hoverNote("Cursor, Claude", "Cursor (~/.cursor/mcp.json)"),
    },
    {
      id: "settings-tools-found-from-project-folder-tooltip",
      rows: "SP-TO-106, SP-TO-107",
      place,
      reach: hoverNote("Claude · cogwork", "Claude · ~/sites/cogwork (~/.claude.json)"),
    },
    {
      id: "settings-tools-found-added-tooltip",
      rows: "SP-TO-103",
      place,
      reach: (window) => hoverForTooltip(window, shownText(window, "Added").first(), "Already in Cogwork."),
    },
    {
      id: "settings-tools-found-unsupported-tooltip",
      rows: "SP-TO-105",
      place,
      reach: hoverNote("Unsupported", "Uses SSE, which Cogwork doesn't support."),
    },
  ],
});
