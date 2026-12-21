// PROTOTYPE — throwaway. The states of the chat thread that writes Workflows, of a chat thread that
// shows its Workflows, and of the import of the Workflow editor prototype (wayfinder ticket #1536).
// Delete this file with the workflow-editor-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const chat = "/layout-prototype";
const editor = "/layout-prototype?surface=workflows&editor=D&workflow=implement";

const button = (window, name) => window.getByRole("button", { name, exact: true });
const inMain = (window, name) => window.getByRole("main").getByRole("button", { name, exact: true });

const turns = [
  {
    message:
      "When Implement opens a pull request, I want a second agent to review it for security problems. Use Codex for the review.",
    reply: "and Codex does the review.",
  },
  {
    message: "Good. If the review asks for changes, send it back to be corrected.",
    reply: "so the new Workflow has a match on it",
  },
  {
    message: "Make the review stricter about tests, and turn both on.",
    reply: "The two Workflows are on.",
  },
  {
    message: "One more: when the review rejects the pull request, tell me.",
    reply: "Which do you want?",
  },
];

const openThread = (window, title) => window.getByRole("button", { name: title }).first().click();

const scrollToEnd = async (window) => {
  await window.getByRole("log").hover();
  await window.mouse.wheel(0, 100_000);
  await expect(button(window, "Scroll to end")).toHaveAttribute("data-active", "false");
  await window.getByRole("navigation", { name: "Thread breadcrumb" }).hover();
};

const playTurns = (count) => async (window) => {
  await openThread(window, "Review each agent pull request");
  for (const { message, reply } of turns.slice(0, count)) {
    await window.getByRole("textbox", { name: "Message" }).fill(message);
    await button(window, "Submit message").click();
    await window.getByText(reply).waitFor();
    await button(window, "Submit message").waitFor();
  }
  await scrollToEnd(window);
};

const chooseSample = async (window, sample) => {
  await button(window, "Import").click();
  await button(window, sample).click();
  await button(window, "Change the text").waitFor();
};

const reviewPastedText = async (window, text) => {
  await button(window, "Import").click();
  await window.getByRole("textbox", { name: "The text of the Workflow" }).fill(text);
  await inMain(window, "Review").click();
  await button(window, "Change the text").waitFor();
};

const validSample = "A valid Workflow";
const sampleThatNeedsServer = "A Workflow that needs a server that is not connected";

const stoppedWorkflow = `---
name: Escalate
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Review
    where: { verdict: rejected }
---

Tell the person with \`tell-person\` that the review rejected the pull request.
`;

const messageWorkflow = `---
name: Morning summary
triggers:
  - when: schedule.daily
    at: "09:00"
sends-to: t-layout
---

List the pull requests that wait for my review.
`;

prototypeStatesScenario({
  title: "Each state of the chat thread and the import of the Workflow editor prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "Settings" }),
  states: [
    {
      id: "workflow-editor-chat-thread",
      rows: "WE-G4",
      place: chat,
      reach: async (window) => {
        await openThread(window, "Review each agent pull request");
        await window.getByText("Send a message to start the conversation.").waitFor();
      },
    },
    {
      id: "workflow-editor-chat-thread-turn-1",
      rows: "WE-100, WE-101, WE-104, WE-105",
      place: chat,
      reach: playTurns(1),
    },
    {
      id: "workflow-editor-chat-thread-turn-1-work-open",
      rows: "WE-104",
      place: chat,
      reach: async (window) => {
        await playTurns(1)(window);
        await button(window, "Worked for 21s").click();
        await window.getByText("Listed 10 Workflows").waitFor();
      },
    },
    {
      id: "workflow-editor-chat-thread-card-document-open",
      rows: "WE-101",
      place: chat,
      reach: async (window) => {
        await playTurns(1)(window);
        await button(window, "Document").click();
        await window.getByLabel("Workflow document").waitFor();
      },
    },
    {
      id: "workflow-editor-chat-thread-open-in-the-editor",
      rows: "WE-18, WE-101",
      place: chat,
      reach: async (window) => {
        await playTurns(1)(window);
        await button(window, "Open in the editor").click();
        await window.getByText("The chat agent created this Workflow").waitFor();
      },
    },
    {
      id: "workflow-editor-chat-thread-turn-2",
      rows: "WE-100, WE-104",
      place: chat,
      reach: playTurns(2),
    },
    {
      id: "workflow-editor-chat-thread-turn-3",
      rows: "WE-102, WE-104, WE-105",
      place: chat,
      reach: playTurns(3),
    },
    {
      id: "workflow-editor-chat-thread-turn-4",
      rows: "WE-100, WE-103, WE-105",
      place: chat,
      reach: playTurns(4),
    },
    {
      id: "workflow-editor-thread-details-workflows",
      rows: "WE-106",
      place: chat,
      reach: async (window) => {
        await openThread(window, "Chat Home Layout");
        await button(window, "Toggle thread details").click();
        await window.getByRole("list", { name: "Workflows that send to this thread" }).waitFor();
      },
    },
    {
      id: "workflow-editor-thread-message-from-workflow",
      rows: "WE-107",
      place: chat,
      reach: async (window) => {
        await openThread(window, "Chat Home Layout");
        await expect(window.getByText("The View menu now has a Worktree grouping.")).toBeInViewport();
        await window.getByRole("log").hover();
        await window.mouse.wheel(0, -100_000);
        await expect(
          window.getByRole("button", { name: /^Morning summary · Each weekday at 09:00/ }),
        ).toBeInViewport();
        await window.getByRole("navigation", { name: "Thread breadcrumb" }).hover();
      },
    },
    {
      id: "workflow-editor-import-choose",
      rows: "WE-110",
      place: editor,
      reach: async (window) => {
        await button(window, "Import").click();
        await window.getByRole("textbox", { name: "The text of the Workflow" }).waitFor();
      },
    },
    {
      id: "workflow-editor-import-choose-pasted-text",
      rows: "WE-110",
      place: editor,
      reach: async (window) => {
        await button(window, "Import").click();
        await window.getByRole("textbox", { name: "The text of the Workflow" }).fill(messageWorkflow);
        await expect(inMain(window, "Review")).toBeEnabled();
      },
    },
    {
      id: "workflow-editor-import-review",
      rows: "WE-111, WE-113, WE-114, WE-116, WE-117, WE-119",
      place: editor,
      reach: (window) => chooseSample(window, validSample),
    },
    {
      id: "workflow-editor-import-review-document-open",
      rows: "WE-110",
      place: editor,
      reach: async (window) => {
        await chooseSample(window, validSample);
        await button(window, "Document").click();
        await window.getByText("name: Stacked implement").waitFor();
      },
    },
    {
      id: "workflow-editor-import-review-name-exists",
      rows: "WE-111 to WE-116, WE-119, WE-Q13, WE-Q14",
      place: editor,
      reach: (window) => chooseSample(window, sampleThatNeedsServer),
    },
    {
      id: "workflow-editor-import-review-project-picker",
      rows: "WE-115, WE-Q14",
      place: editor,
      reach: async (window) => {
        await chooseSample(window, sampleThatNeedsServer);
        await window.getByRole("combobox", { name: "The Project of this machine in place of atlas" }).click();
        await window.getByRole("option", { name: "colony" }).waitFor();
      },
    },
    {
      id: "workflow-editor-import-review-does-not-decode",
      rows: "WE-118",
      place: editor,
      reach: async (window) => {
        await chooseSample(window, "A text that does not decode");
        await window.getByText("This text does not decode").waitFor();
      },
    },
    {
      id: "workflow-editor-import-review-diagnostics",
      rows: "WE-111, WE-112, WE-117",
      place: editor,
      reach: async (window) => {
        await reviewPastedText(window, stoppedWorkflow);
        await window.getByText("No Run starts until the Workflow has no Diagnostic that stops it.").waitFor();
      },
    },
    {
      id: "workflow-editor-import-review-message-workflow",
      rows: "WE-111, WE-113, WE-117",
      place: editor,
      reach: async (window) => {
        await reviewPastedText(window, messageWorkflow);
        await window.getByText("What it sends").waitFor();
      },
    },
    {
      id: "workflow-editor-imported-workflow",
      rows: "WE-119",
      place: editor,
      reach: async (window) => {
        await chooseSample(window, validSample);
        await inMain(window, "Import").click();
        await window.getByRole("textbox", { name: "Name of the Workflow" }).waitFor();
      },
    },
  ],
});
