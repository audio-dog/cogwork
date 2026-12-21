// PROTOTYPE — throwaway. The states of the page, the list and the header of the Workflow editor
// prototype (wayfinder ticket #1536), with one state for each rejected variant. Delete this file with
// the workflow-editor-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const editor = (workflow, variant = "D") =>
  `/layout-prototype?surface=workflows&editor=${variant}&workflow=${workflow}`;

const button = (window, name) => window.getByRole("button", { name, exact: true });
const menuItem = (window, name) => window.getByRole("menuitem", { name });
const when = (window) => window.getByRole("region", { name: "When" });
const documentText = (window) => window.getByRole("textbox", { name: "The Workflow document" });

const createWorkflow = async (window, form) => {
  await button(window, "New").click();
  await menuItem(window, form).click();
  await button(window, "Save").waitFor();
};

const addOneTimeTrigger = async (window) => {
  await button(window, "Trigger").click();
  await menuItem(window, "One time").click();
  await window.getByText("A save refuses this text.").waitFor();
};

// The instructions have a spelling check that marks a word at a different moment on each run, so the
// draft is a change of the name.
const saveOnNewerRevision = async (window) => {
  const name = window.getByRole("textbox", { name: "Name of the Workflow" });
  await name.click();
  await name.fill("Implement an issue");
  await name.press("ControlOrMeta+s");
  await button(window, "Reload").waitFor();
};

const writeDocument = async (window, text) => {
  await window.getByRole("tab", { name: "Text" }).click();
  await documentText(window).fill(text);
  await window.getByRole("tab", { name: "Editor" }).click();
};

const chainOnMessageWorkflow = `---
name: Escalate
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Morning summary
---

Tell the person.
`;

const brokenFrontMatter = `---
name: [Implement
---

Implement this issue.
`;

prototypeStatesScenario({
  title:
    "Each state of the page, the list and the header of the Workflow editor prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "Settings" }),
  states: [
    { id: "workflow-editor-triage", rows: "WE-5, WE-30, WE-32, WE-65", place: editor("triage") },
    {
      id: "workflow-editor-implement",
      rows: "WE-2, WE-3, WE-5, WE-10 to WE-13, WE-17, WE-30 to WE-33, WE-50 to WE-53, WE-59, WE-61, WE-63, WE-65, WE-67, WE-68, WE-90 to WE-92, WE-D1, WE-D3 to WE-D6, WE-D8, WE-Q11, WE-Q16",
      place: editor("implement"),
    },
    { id: "workflow-editor-review", rows: "WE-30, WE-37, WE-61", place: editor("review") },
    {
      id: "workflow-editor-correct-the-findings",
      rows: "WE-37, WE-38",
      place: editor("correct-the-findings"),
    },
    {
      id: "workflow-editor-follow-up",
      rows: "WE-5, WE-26, WE-27, WE-30, WE-68",
      place: editor("follow-up"),
    },
    {
      id: "workflow-editor-granola-to-issue",
      rows: "WE-54, WE-60, WE-65, WE-68",
      place: editor("granola-to-issue"),
    },
    {
      id: "workflow-editor-morning-summary",
      rows: "WE-30, WE-72 to WE-74, WE-92, WE-Q8",
      place: editor("morning-summary"),
    },
    {
      id: "workflow-editor-escalate",
      rows: "WE-6, WE-12, WE-19, WE-25, WE-27, WE-42, WE-92",
      place: editor("escalate"),
    },
    {
      id: "workflow-editor-retro",
      rows: "WE-6, WE-19, WE-25, WE-27, WE-37, WE-68",
      place: editor("retro"),
    },
    {
      id: "workflow-editor-verify-a-pull-request",
      rows: "WE-6, WE-11, WE-26, WE-27, WE-67, WE-68",
      place: editor("verify-a-pull-request"),
    },
    {
      id: "workflow-editor-narrow-window",
      rows: "WE-2",
      place: editor("implement"),
      viewport: { width: 1100, height: 760 },
    },
    { id: "workflow-editor-variant-a", rows: "WE-D1, WE-D2", place: editor("implement", "A") },
    { id: "workflow-editor-variant-b", rows: "WE-D1, WE-D2", place: editor("implement", "B") },
    { id: "workflow-editor-variant-c", rows: "WE-D1, WE-D3", place: editor("implement", "C") },
    {
      id: "workflow-editor-new-menu",
      rows: "WE-4",
      place: editor("implement"),
      reach: async (window) => {
        await button(window, "New").click();
        await menuItem(window, "Start a Run").waitFor();
      },
    },
    {
      id: "workflow-editor-new-run-workflow",
      rows: "WE-4, WE-13, WE-14, WE-50, WE-97",
      place: editor("implement"),
      reach: async (window) => {
        await createWorkflow(window, "Start a Run");
        await button(window, "Triage each new issue").waitFor();
      },
    },
    {
      id: "workflow-editor-new-message-workflow",
      rows: "WE-4, WE-14, WE-72, WE-73",
      place: editor("implement"),
      reach: async (window) => {
        await createWorkflow(window, "Send a message to a thread");
        await window.getByRole("textbox", { name: "Message", exact: true }).waitFor();
      },
    },
    {
      id: "workflow-editor-new-workflow-on-switch-tooltip",
      rows: "WE-Q9",
      place: editor("implement"),
      reach: async (window) => {
        await createWorkflow(window, "Start a Run");
        await window.getByRole("switch", { name: "On" }).hover({ force: true });
        await window.getByText("Save the Workflow first.").waitFor();
      },
    },
    {
      id: "workflow-editor-unsaved-change",
      rows: "WE-10, WE-13",
      place: editor("implement"),
      reach: async (window) => {
        const name = window.getByRole("textbox", { name: "Name of the Workflow" });
        await name.click();
        await name.fill("Implement an issue");
        await button(window, "Discard").waitFor();
      },
    },
    {
      id: "workflow-editor-save-will-refuse",
      rows: "WE-14, WE-G8",
      place: editor("implement"),
      reach: addOneTimeTrigger,
    },
    {
      id: "workflow-editor-save-refused",
      rows: "WE-14",
      place: editor("implement"),
      reach: async (window) => {
        await addOneTimeTrigger(window);
        await button(window, "Save").click();
        await window.getByRole("alert").filter({ hasText: "The save refused this text." }).waitFor();
      },
    },
    {
      id: "workflow-editor-newer-revision-exists",
      rows: "WE-15",
      place: `${editor("implement")}&state=newer-revision`,
      reach: saveOnNewerRevision,
    },
    {
      id: "workflow-editor-newer-revision-reloaded",
      rows: "WE-15",
      place: `${editor("implement")}&state=newer-revision`,
      reach: async (window) => {
        await saveOnNewerRevision(window);
        await button(window, "Reload").click();
        await window.getByText("Keep the pull request small.").waitFor();
      },
    },
    {
      id: "workflow-editor-more-actions-menu",
      rows: "WE-16, WE-G7",
      place: editor("implement"),
      reach: async (window) => {
        await button(window, "More actions").click();
        await menuItem(window, "Run now").waitFor();
      },
    },
    {
      id: "workflow-editor-agent-changed-workflow",
      rows: "WE-18, WE-93 to WE-96, WE-Q2, WE-Q3",
      place: editor("escalate"),
      reach: async (window) => {
        await button(window, "Correct what stops this Workflow").click();
        await window.getByText("which is the nearest to").waitFor();
        await button(window, "See the change").waitFor();
      },
    },
    {
      id: "workflow-editor-agent-change-at-start",
      rows: "WE-18, WE-95",
      place: `${editor("implement")}&state=agent-change`,
      reach: (window) => button(window, "See the change").waitFor(),
    },
    {
      id: "workflow-editor-agent-created-workflow",
      rows: "WE-18, WE-97, WE-Q4",
      place: editor("implement"),
      reach: async (window) => {
        await createWorkflow(window, "Start a Run");
        await button(window, "Triage each new issue").click();
        await window.getByRole("button", { name: /workflows · create/ }).waitFor();
        await window.getByText("The chat agent created this Workflow").waitFor();
      },
    },
    {
      id: "workflow-editor-stop-banner-shows-control",
      rows: "WE-19, WE-25",
      place: editor("escalate"),
      reach: async (window) => {
        await button(window, "Show").click();
        await window.locator("[data-marked]").waitFor();
      },
    },
    {
      id: "workflow-editor-settings-do-not-parse",
      rows: "WE-20, WE-14",
      place: editor("implement"),
      reach: async (window) => {
        await writeDocument(window, brokenFrontMatter);
        await button(window, "Open the text").waitFor();
      },
    },
    {
      id: "workflow-editor-chain-names-missing-workflow",
      rows: "WE-16, WE-27",
      place: editor("review"),
      reach: async (window) => {
        await button(window, "More actions").click();
        await menuItem(window, "Delete").click();
        await button(window, "Correct the findings").click();
        await window.getByText("This Workflow does not run").waitFor();
      },
    },
    {
      id: "workflow-editor-chain-names-message-workflow",
      rows: "WE-27",
      place: editor("escalate"),
      reach: async (window) => {
        await writeDocument(window, chainOnMessageWorkflow);
        await window.getByText("sends a message, and it starts no Run").waitFor();
      },
    },
    {
      id: "workflow-editor-match-on-missing-field",
      rows: "WE-27, WE-42",
      place: editor("correct-the-findings"),
      reach: async (window) => {
        await when(window).getByRole("button", { name: "Review", exact: true }).click();
        await window.getByRole("menuitemradio", { name: "Implement" }).click();
        await window.getByText("This Workflow does not run").waitFor();
      },
    },
    {
      id: "workflow-editor-stop-hover-card",
      rows: "WE-25, WE-42",
      place: editor("escalate"),
      reach: async (window) => {
        await when(window).getByLabel("This stops the Workflow").hover();
        await window.getByText("This stops the Workflow", { exact: true }).waitFor();
      },
    },
    {
      id: "workflow-editor-advice-hover-card",
      rows: "WE-26, WE-27",
      place: editor("follow-up"),
      reach: async (window) => {
        await window.getByLabel("Advice").hover();
        await window.getByText("starts after this Workflow").waitFor();
      },
    },
  ],
});
