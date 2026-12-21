// PROTOTYPE — throwaway. The states of the composer of the Workflow editor prototype (wayfinder ticket
// #1536): the instructions, the `@` menu, the row "Uses", and the settings in the footer. Delete this
// file with the workflow-editor-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const editor = (workflow) => `/layout-prototype?surface=workflows&editor=D&workflow=${workflow}`;

const button = (window, name) => window.getByRole("button", { name, exact: true });
const projects = (window) => window.getByRole("combobox", { name: "Projects" });
const mentionGroup = (window, name) => window.getByRole("list", { name });

const typeInInstructions = async (window, text) => {
  await window.getByRole("textbox", { name: "Instructions" }).click();
  await window.keyboard.press("ControlOrMeta+ArrowDown");
  await window.keyboard.type(text);
};

const chooseMention = async (window, typed, name) => {
  await typeInInstructions(window, typed);
  await mentionGroup(window, "MCP servers").getByRole("button", { name }).click();
};

const hoverInUses = (window, name) => window.getByText(name, { exact: true }).last().hover();

const openMore = (window) => window.getByRole("button", { name: /^More(?! actions)/ }).click();

prototypeStatesScenario({
  title: "Each state of the composer of the Workflow editor prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "Settings" }),
  states: [
    {
      id: "workflow-editor-mention-menu",
      rows: "WE-55, WE-56, WE-58",
      place: editor("implement"),
      reach: async (window) => {
        await button(window, "Add a Tool, a Skill or an MCP server").click();
        await mentionGroup(window, "Cogwork Tools").waitFor();
      },
    },
    {
      id: "workflow-editor-mention-menu-filtered",
      rows: "WE-55, WE-56",
      place: editor("implement"),
      reach: async (window) => {
        await typeInInstructions(window, " @s");
        await mentionGroup(window, "MCP servers").getByText("Needs sign-in").waitFor();
      },
    },
    {
      id: "workflow-editor-mention-menu-no-match",
      rows: "WE-55",
      place: editor("implement"),
      reach: async (window) => {
        await typeInInstructions(window, " @zz");
        await window.getByText("No Cogwork Tool, Skill or MCP server has this name.").waitFor();
      },
    },
    {
      id: "workflow-editor-mention-menu-above-the-line",
      rows: "WE-55",
      place: editor("implement"),
      viewport: { width: 1440, height: 640 },
      reach: async (window) => {
        await typeInInstructions(window, " @");
        await mentionGroup(window, "Cogwork Tools").waitFor();
      },
    },
    {
      id: "workflow-editor-mention-chosen",
      rows: "WE-54, WE-57, WE-60",
      place: editor("implement"),
      reach: async (window) => {
        await chooseMention(window, " Find the issue in @lin", "linear");
        await button(window, "Do not require linear").waitFor();
      },
    },
    {
      id: "workflow-editor-typed-code-span",
      rows: "WE-53, WE-54",
      place: editor("implement"),
      reach: async (window) => {
        await typeInInstructions(window, " Read the errors in `sentry` and run `pnpm test`.");
        await window.getByLabel("Advice").waitFor();
      },
    },
    {
      id: "workflow-editor-uses-skill-hover-card",
      rows: "WE-59",
      place: editor("implement"),
      reach: async (window) => {
        await hoverInUses(window, "tdd");
        await window.getByText("Write the test first").waitFor();
      },
    },
    {
      id: "workflow-editor-uses-waiting-server-hover-card",
      rows: "WE-59, WE-60",
      place: editor("granola-to-issue"),
      reach: async (window) => {
        await window.getByText("not connected").hover();
        await window.getByText("A Run does not start until this MCP server is ready.").waitFor();
      },
    },
    {
      id: "workflow-editor-uses-unrequired-server-hover-card",
      rows: "WE-27, WE-59",
      place: editor("verify-a-pull-request"),
      reach: async (window) => {
        await hoverInUses(window, "sentry");
        await button(window, "Require it").waitFor();
      },
    },
    {
      id: "workflow-editor-uses-ready-server-hover-card",
      rows: "WE-57, WE-59, WE-60",
      place: editor("implement"),
      reach: async (window) => {
        await chooseMention(window, " @git", "github");
        await hoverInUses(window, "github");
        await window.getByText("search_code, get_pull_request, list_check_runs").waitFor();
      },
    },
    {
      id: "workflow-editor-uses-required-server-not-in-instructions",
      rows: "WE-60, WE-Q10",
      place: editor("granola-to-issue"),
      reach: async (window) => {
        await window.getByRole("textbox", { name: "Instructions" }).fill("Read the meeting note.");
        await button(window, "Discard").waitFor();
      },
    },
    {
      id: "workflow-editor-model-picker",
      rows: "WE-61, WE-62, WE-Q5",
      place: editor("implement"),
      reach: async (window) => {
        await button(window, "Opus 5, Medium").click();
        await window.getByPlaceholder("Search models...").waitFor();
      },
    },
    {
      id: "workflow-editor-model-picker-permissions",
      rows: "WE-61",
      place: editor("implement"),
      reach: async (window) => {
        await button(window, "Opus 5, Medium").click();
        await window.getByRole("button", { name: "Full access" }).last().click();
        await window.getByRole("group", { name: "Permissions" }).waitFor();
      },
    },
    {
      id: "workflow-editor-permission-popover",
      rows: "WE-63",
      place: editor("implement"),
      reach: async (window) => {
        await button(window, "Permissions: Full access").click();
        await window.getByRole("group", { name: "Permissions" }).waitFor();
      },
    },
    {
      id: "workflow-editor-permission-mode-not-available",
      rows: "WE-64",
      place: editor("retro"),
      reach: async (window) => {
        await button(window, "Permissions: Full access").click();
        // A forced hover does not wait for the popover to stop, so a hover that waits goes first.
        await button(window, "Auto-accept edits").hover();
        await button(window, "Supervised").hover({ force: true });
        await window.getByText("Cursor doesn't support approvals yet.").waitFor();
      },
    },
    {
      id: "workflow-editor-works-in-menu",
      rows: "WE-65, WE-Q5",
      place: editor("implement"),
      reach: async (window) => {
        await button(window, "Where the Run works").click();
        await window.getByRole("menuitem", { name: "Use the default" }).waitFor();
      },
    },
    {
      id: "workflow-editor-projects-menu",
      rows: "WE-66, WE-67, WE-Q17",
      place: editor("implement"),
      reach: async (window) => {
        await projects(window).click();
        await window.getByPlaceholder("Search projects...").waitFor();
      },
    },
    {
      id: "workflow-editor-projects-menu-row-hover",
      rows: "WE-66, WE-67",
      place: editor("verify-a-pull-request"),
      reach: async (window) => {
        await projects(window).click();
        await window.getByRole("option", { name: "colony" }).hover();
        await window.getByTitle("Project settings for colony").waitFor();
      },
    },
    {
      id: "workflow-editor-projects-two-selected",
      rows: "WE-66, WE-67",
      place: editor("verify-a-pull-request"),
      reach: async (window) => {
        await projects(window).click();
        await window.getByRole("option", { name: "colony" }).click({ modifiers: ["Shift"] });
        await projects(window).filter({ hasText: "cogwork, colony" }).waitFor();
      },
    },
    {
      id: "workflow-editor-more-plan-mode-stopped",
      rows: "WE-25, WE-68, WE-69, WE-D7",
      place: editor("retro"),
      reach: async (window) => {
        await openMore(window);
        await window.getByRole("switch", { name: "Wait for approval of a plan" }).waitFor();
      },
    },
    {
      id: "workflow-editor-more-popover",
      rows: "WE-68, WE-70, WE-71",
      place: editor("verify-a-pull-request"),
      reach: async (window) => {
        await openMore(window);
        await window.getByRole("textbox", { name: "Runs for one item" }).waitFor();
      },
    },
    {
      id: "workflow-editor-more-popover-no-setting",
      rows: "WE-68 to WE-71",
      place: editor("granola-to-issue"),
      reach: async (window) => {
        await openMore(window);
        await window.getByText("This Workflow declares no result.").waitFor();
      },
    },
    {
      id: "workflow-editor-more-popover-advice",
      rows: "WE-26, WE-68",
      place: editor("follow-up"),
      reach: async (window) => {
        await openMore(window);
        await window.getByText("This Workflow declares no result.").waitFor();
      },
    },
    {
      id: "workflow-editor-more-time-limit-unit-select",
      rows: "WE-70",
      place: editor("verify-a-pull-request"),
      reach: async (window) => {
        await openMore(window);
        await window.getByRole("combobox", { name: "Unit of time limit" }).click();
        await window.getByRole("option", { name: "days" }).waitFor();
      },
    },
    {
      id: "workflow-editor-more-result-list-field",
      rows: "WE-71",
      place: editor("review"),
      reach: async (window) => {
        await openMore(window);
        await window.getByRole("textbox", { name: "Values of verdict" }).waitFor();
      },
    },
    {
      id: "workflow-editor-more-result-kind-select",
      rows: "WE-71",
      place: editor("review"),
      reach: async (window) => {
        await openMore(window);
        await window.getByRole("combobox", { name: "Kind of verdict" }).click();
        await window.getByRole("option", { name: "Yes or no" }).waitFor();
      },
    },
    {
      id: "workflow-editor-more-result-field-added",
      rows: "WE-71",
      place: editor("granola-to-issue"),
      reach: async (window) => {
        await openMore(window);
        await button(window, "Field").click();
        await window.getByRole("textbox", { name: "Name of the field" }).waitFor();
      },
    },
    {
      id: "workflow-editor-sends-to-menu",
      rows: "WE-73",
      place: editor("morning-summary"),
      reach: async (window) => {
        await window.getByRole("button", { name: /^Sends to/ }).click();
        await window.getByRole("menuitemradio", { name: "Chat Home Layout" }).waitFor();
      },
    },
  ],
});
