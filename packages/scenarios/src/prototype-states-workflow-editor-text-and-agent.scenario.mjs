// PROTOTYPE — throwaway. The states of the text view and of the conversation with the chat agent of
// the Workflow editor prototype (wayfinder ticket #1536). Delete this file with the
// workflow-editor-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const editor = (workflow) => `/layout-prototype?surface=workflows&editor=D&workflow=${workflow}`;

const button = (window, name) => window.getByRole("button", { name, exact: true });
const documentText = (window) => window.getByRole("textbox", { name: "The Workflow document" });

const openTextView = async (window) => {
  await window.getByRole("tab", { name: "Text" }).click();
  await documentText(window).waitFor();
};

// The mark of a line is in the copy of the text that a screen reader does not read, so it has no role.
const hoverLineMark = (window) => window.locator(".wfb-mark").hover();

const ask = async (window, request) => {
  await window.getByRole("textbox", { name: "Message the chat agent" }).fill(request);
  await button(window, "Send the message").click();
};

const correctWhatStops = async (window) => {
  await button(window, "Correct what stops this Workflow").click();
  await window.getByText("which is the nearest to").waitFor();
};

const brokenFrontMatter = `---
name: [Implement
---

Implement this issue.
`;

prototypeStatesScenario({
  title:
    "Each state of the text view and the conversation of the Workflow editor prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "Settings" }),
  states: [
    {
      id: "workflow-editor-text-view",
      rows: "WE-17, WE-80, WE-81, WE-83, WE-D2, WE-Q6",
      place: editor("implement"),
      reach: openTextView,
    },
    {
      id: "workflow-editor-text-view-message-workflow",
      rows: "WE-80, WE-83",
      place: editor("morning-summary"),
      reach: async (window) => {
        await openTextView(window);
        await window.getByText("Sends a message").waitFor();
      },
    },
    {
      id: "workflow-editor-text-view-stop-mark",
      rows: "WE-82",
      place: editor("escalate"),
      reach: async (window) => {
        await openTextView(window);
        await hoverLineMark(window);
        await window.getByText("This Workflow does not run.").waitFor();
      },
    },
    {
      id: "workflow-editor-text-view-advice-mark",
      rows: "WE-82",
      place: editor("verify-a-pull-request"),
      reach: async (window) => {
        await openTextView(window);
        await hoverLineMark(window);
        await window.getByText("The instructions name the MCP server").waitFor();
      },
    },
    {
      id: "workflow-editor-text-view-refusal-mark",
      rows: "WE-14, WE-82, WE-83, WE-G8",
      place: editor("implement"),
      reach: async (window) => {
        await button(window, "Trigger").click();
        await window.getByRole("menuitem", { name: "One time" }).click();
        await openTextView(window);
        await hoverLineMark(window);
        await window.getByText("A save refuses this text.", { exact: true }).waitFor();
      },
    },
    {
      id: "workflow-editor-text-view-settings-do-not-parse",
      rows: "WE-20, WE-82, WE-83",
      place: editor("implement"),
      reach: async (window) => {
        await openTextView(window);
        await documentText(window).fill(brokenFrontMatter);
        await button(window, "Discard").waitFor();
      },
    },
    {
      id: "workflow-editor-text-view-after-effort-choice",
      rows: "WE-62, WE-87, WE-Q7",
      place: editor("implement"),
      reach: async (window) => {
        await button(window, "Opus 5, Medium").click();
        await button(window, "High").click();
        await button(window, "Opus 5, High").waitFor();
        await window.keyboard.press("Escape");
        await openTextView(window);
        await button(window, "Discard").waitFor();
      },
    },
    {
      id: "workflow-editor-text-view-agent-change",
      rows: "WE-18, WE-84",
      place: editor("escalate"),
      reach: async (window) => {
        await correctWhatStops(window);
        await button(window, "See the change").click();
        await documentText(window).waitFor();
      },
    },
    {
      id: "workflow-editor-text-view-mention-menu",
      rows: "WE-85",
      place: editor("implement"),
      reach: async (window) => {
        await openTextView(window);
        await documentText(window).click();
        await window.keyboard.press("ControlOrMeta+ArrowDown");
        await window.keyboard.type("Use @");
        await window.getByRole("list", { name: "Cogwork Tools" }).waitFor();
      },
    },
    {
      id: "workflow-editor-agent-call-document-open",
      rows: "WE-94",
      place: editor("escalate"),
      reach: async (window) => {
        await correctWhatStops(window);
        await window.getByRole("button", { name: /workflows · replace/ }).click();
        await window.getByText("where: { verdict: changes-requested }").waitFor();
      },
    },
    {
      id: "workflow-editor-agent-asks-a-question",
      rows: "WE-91, WE-98",
      place: editor("implement"),
      reach: async (window) => {
        await ask(window, "Make it better");
        await window.getByText("What must change").waitFor();
      },
    },
    {
      id: "workflow-editor-agent-declines-unsaved-change",
      rows: "WE-Q1",
      place: editor("implement"),
      reach: async (window) => {
        const name = window.getByRole("textbox", { name: "Name of the Workflow" });
        await name.click();
        await name.fill("Implement an issue");
        await ask(window, "Use Codex for this");
        await window.getByText("Save it or discard it, then ask again.").waitFor();
      },
    },
    {
      id: "workflow-editor-agent-turns-workflow-on",
      rows: "WE-93, WE-Q15",
      place: editor("verify-a-pull-request"),
      reach: async (window) => {
        await ask(window, "Turn it on");
        await window.getByText("It is on.").waitFor();
      },
    },
    {
      id: "workflow-editor-agent-one-call-each-turn",
      rows: "WE-Q15",
      place: editor("verify-a-pull-request"),
      reach: async (window) => {
        await ask(window, "Use Codex for this and turn it on");
        await window.getByText("One call does one thing").waitFor();
      },
    },
  ],
});
