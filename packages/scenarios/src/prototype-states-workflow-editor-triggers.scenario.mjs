// PROTOTYPE — throwaway. The states of the section "When" of the Workflow editor prototype (wayfinder
// ticket #1536): the Triggers, their parts, and the match of a chain Trigger. Delete this file with
// the workflow-editor-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const editor = (workflow) => `/layout-prototype?surface=workflows&editor=D&workflow=${workflow}`;

const button = (window, name) => window.getByRole("button", { name, exact: true });
const menuItem = (window, name) => window.getByRole("menuitem", { name });
const radioItem = (window, name) => window.getByRole("menuitemradio", { name });
const when = (window) => window.getByRole("region", { name: "When" });
const part = (window, name) => when(window).getByRole("button", { name, exact: true });
const startedBy = (window) => window.getByRole("button", { name: /^Who can start a Run/ });

const addTrigger = async (window, entry) => {
  await button(window, "Trigger").click();
  await menuItem(window, entry).click();
};

const openPartOfNewTrigger = (window) =>
  when(window).getByRole("listitem").last().getByRole("button").first().click();

prototypeStatesScenario({
  title: "Each state of the Triggers of the Workflow editor prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "Settings" }),
  states: [
    {
      id: "workflow-editor-trigger-label-popover",
      rows: "WE-31",
      place: editor("implement"),
      reach: async (window) => {
        await part(window, "ready-for-agent").click();
        await window.getByRole("textbox", { name: "Label" }).waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-optional-label-popover",
      rows: "WE-31",
      place: editor("triage"),
      reach: async (window) => {
        await part(window, "with the label needs-info").click();
        await window.getByRole("textbox", { name: "Only with the label" }).waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-interval-popover",
      rows: "WE-31, WE-35",
      place: editor("morning-summary"),
      reach: async (window) => {
        await addTrigger(window, "An interval");
        await openPartOfNewTrigger(window);
        await window.getByRole("textbox", { name: "Interval" }).waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-time-popover",
      rows: "WE-31",
      place: editor("morning-summary"),
      reach: async (window) => {
        await part(window, "09:00").click();
        await window.getByLabel("Time of day").waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-weekdays-popover",
      rows: "WE-31",
      place: editor("morning-summary"),
      reach: async (window) => {
        await part(window, "Each weekday").click();
        await window.getByRole("group", { name: "Days of the week" }).waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-date-time-popover",
      rows: "WE-31, WE-G8",
      place: editor("morning-summary"),
      reach: async (window) => {
        await addTrigger(window, "One time");
        await openPartOfNewTrigger(window);
        await window.getByLabel("Date and time").waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-bot-popover",
      rows: "WE-31",
      place: editor("follow-up"),
      reach: async (window) => {
        await part(window, "cursor[bot]").click();
        await window.getByRole("textbox", { name: "Bot" }).waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-workflow-menu",
      rows: "WE-31, WE-37",
      place: editor("review"),
      reach: async (window) => {
        await part(window, "Implement").click();
        await radioItem(window, "Implement").waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-run-end-menu",
      rows: "WE-37",
      place: editor("review"),
      reach: async (window) => {
        await part(window, "ended").click();
        await radioItem(window, "Failed").waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-filters-menu",
      rows: "WE-32",
      place: editor("implement"),
      reach: async (window) => {
        await part(window, "not blocked, has no open pull request").click();
        await window.getByRole("menuitemcheckbox", { name: "Not blocked" }).waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-started-by-popover",
      rows: "WE-33",
      place: editor("implement"),
      reach: async (window) => {
        await startedBy(window).click();
        await window.getByRole("textbox", { name: "Named people" }).waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-started-by-each-person",
      rows: "WE-33, WE-Q11",
      place: editor("implement"),
      reach: async (window) => {
        await startedBy(window).click();
        await button(window, "Each person").click();
        await button(window, "Who can start a Run: Each person").waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-started-by-named-people",
      rows: "WE-33, WE-Q11",
      place: editor("implement"),
      reach: async (window) => {
        await startedBy(window).click();
        await window.getByRole("textbox", { name: "Named people" }).fill("octocat, hubot");
        await button(window, "Who can start a Run: octocat, hubot").waitFor();
      },
    },
    {
      id: "workflow-editor-trigger-row-hover",
      rows: "WE-34",
      place: editor("implement"),
      reach: async (window) => {
        await when(window).getByRole("listitem").first().hover();
        await button(window, "Remove this Trigger").waitFor();
      },
    },
    {
      id: "workflow-editor-add-trigger-menu",
      rows: "WE-35",
      place: editor("implement"),
      reach: async (window) => {
        await button(window, "Trigger").click();
        await menuItem(window, "A Run of a Workflow ended").waitFor();
      },
    },
    {
      id: "workflow-editor-add-trigger-menu-message-workflow",
      rows: "WE-36, WE-74",
      place: editor("morning-summary"),
      reach: async (window) => {
        await button(window, "Trigger").click();
        await menuItem(window, "One time").waitFor();
      },
    },
    {
      id: "workflow-editor-add-match-menu",
      rows: "WE-39",
      place: editor("review"),
      reach: async (window) => {
        await part(window, "match").click();
        await menuItem(window, "pull-request").waitFor();
      },
    },
    {
      id: "workflow-editor-add-match-menu-list-values",
      rows: "WE-39, WE-40",
      place: editor("correct-the-findings"),
      reach: async (window) => {
        await button(window, "Remove the match on verdict").click();
        await part(window, "match").click();
        await menuItem(window, "verdict").hover();
        await menuItem(window, "approved").waitFor();
      },
    },
    {
      id: "workflow-editor-add-match-menu-yes-or-no-values",
      rows: "WE-39, WE-40",
      place: editor("review"),
      reach: async (window) => {
        await part(window, "Implement").click();
        await radioItem(window, "Verify a pull request").click();
        await part(window, "match").click();
        await menuItem(window, "passed").hover();
        await window.getByRole("menuitem", { name: "yes", exact: true }).waitFor();
      },
    },
    {
      id: "workflow-editor-add-match-menu-each-field-matched",
      rows: "WE-39",
      place: editor("correct-the-findings"),
      reach: async (window) => {
        await part(window, "match").click();
        await window.getByText("Each field of the result has a match").waitFor();
      },
    },
    {
      id: "workflow-editor-add-match-menu-no-result",
      rows: "WE-41",
      place: editor("retro"),
      reach: async (window) => {
        await part(window, "match").last().click();
        await window.getByText("Follow-up declares no result that a match can read").waitFor();
      },
    },
    {
      id: "workflow-editor-match-value-menu",
      rows: "WE-38, WE-40",
      place: editor("correct-the-findings"),
      reach: async (window) => {
        await part(window, "changes-requested").click();
        await radioItem(window, "approved").waitFor();
      },
    },
    {
      id: "workflow-editor-match-text-value",
      rows: "WE-38, WE-40",
      place: editor("review"),
      reach: async (window) => {
        await part(window, "match").click();
        await menuItem(window, "pull-request").click();
        await window.getByRole("textbox", { name: "The value of pull-request" }).fill("https://github.com");
        await button(window, "Remove the match on pull-request").waitFor();
      },
    },
  ],
});
