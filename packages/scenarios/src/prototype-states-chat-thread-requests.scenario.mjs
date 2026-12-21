// PROTOTYPE — throwaway. The states of the requests from the agent in the open thread of the chat
// home layout prototype (wayfinder ticket #1535): approvals, questions and secrets.
// Delete this file with the layout-prototype files.

import { inThread, place, ready, viewport } from "./prototype-states-chat-thread.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const approval = "Flaky Banner Scenario";
const question = "Project Term Rename";
const secret = "Lint Rule Pack";

const button = (window, name) => window.getByRole("button", { name });
const click = (window, name) => button(window, name).click();
const secretField = (window) => window.getByRole("textbox", { name: "Linear API key" });

const toSecondQuestion = async (window) => {
  await window.getByRole("radio", { name: /^No alias/ }).click();
  await window.getByRole("group", { name: "Scope" }).waitFor();
};

const toLastQuestion = async (window) => {
  await toSecondQuestion(window);
  await window.getByRole("checkbox", { name: /^Engine types/ }).click();
  await window.getByRole("checkbox", { name: /^Docs and ADRs/ }).click();
  await click(window, "Next question");
  await window.getByRole("group", { name: "Migration" }).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the requests from the agent of the chat home layout prototype shows with no error",
  viewport,
  ready,
  states: [
    {
      id: "chat-thread-approval-command",
      rows: "LP-219, LP-255, LP-259",
      place,
      reach: inThread(approval, (window) =>
        window.getByRole("region", { name: "Command approval" }).waitFor(),
      ),
    },
    {
      id: "chat-thread-approval-more-options-menu",
      rows: "LP-255",
      place,
      reach: inThread(approval, async (window) => {
        await click(window, "More approval options");
        await window.getByRole("menuitem", { name: "Always allow this session" }).waitFor();
      }),
    },
    {
      id: "chat-thread-approval-why-popover",
      rows: "LP-256",
      place,
      reach: inThread(
        approval,
        async (window) => {
          await button(window, "Why am I being asked this?").hover();
          await window.getByRole("dialog", { name: "Why am I being asked this?" }).waitFor();
        },
        { pointerStays: true },
      ),
    },
    {
      id: "chat-thread-approval-declined",
      rows: "LP-255",
      place,
      reach: inThread(approval, async (window) => {
        await click(window, "Decline");
        await window.getByText("Command approval · Declined").waitFor();
      }),
    },
    {
      id: "chat-thread-approval-approved",
      rows: "LP-255",
      place,
      reach: inThread(approval, async (window) => {
        await click(window, "Approve");
        await window.getByText("Pushed. The branch is up to date with the remote.").waitFor();
        await button(window, "Submit message").waitFor();
      }),
    },
    {
      id: "chat-thread-question-drawer",
      rows: "LP-261, LP-266, LP-287",
      place,
      reach: inThread(question, (window) => window.getByRole("group", { name: "Old name" }).waitFor()),
    },
    {
      id: "chat-thread-question-drawer-folded",
      rows: "LP-261",
      place,
      reach: inThread(question, async (window) => {
        await click(window, "Hide the question and its options");
        await button(window, "Show the question and its options").waitFor();
      }),
    },
    {
      id: "chat-thread-question-own-answer",
      rows: "LP-261",
      place,
      reach: inThread(question, async (window) => {
        await window.getByRole("textbox", { name: "Your own answer" }).fill("Keep it for two releases");
        await window.getByRole("button", { name: "Next question", disabled: false }).waitFor();
      }),
    },
    {
      id: "chat-thread-question-multiple-answers",
      rows: "LP-261",
      place,
      reach: inThread(question, async (window) => {
        await toSecondQuestion(window);
        await window.getByRole("checkbox", { name: /^Engine types/ }).click();
        await window.getByRole("checkbox", { name: /^Docs and ADRs/ }).click();
        await window.getByRole("button", { name: "Next question", disabled: false }).waitFor();
      }),
    },
    {
      id: "chat-thread-question-last-with-preview",
      rows: "LP-261",
      place,
      reach: inThread(question, toLastQuestion),
    },
    {
      id: "chat-thread-question-answered",
      rows: "LP-261",
      place,
      reach: inThread(question, async (window) => {
        await toLastQuestion(window);
        await window.getByRole("radio", { name: /^At the next boot/ }).click();
        await window.getByText(/^Answered questions/).waitFor();
      }),
    },
    {
      id: "chat-thread-question-dismissed",
      rows: "LP-261",
      place,
      reach: inThread(question, async (window) => {
        await click(window, "Dismiss question without answering");
        await window.getByText("Question dismissed").waitFor();
      }),
    },
    {
      id: "chat-thread-secret-request",
      rows: "LP-263, LP-266, LP-268",
      place,
      reach: inThread(secret, (window) => secretField(window).waitFor()),
    },
    {
      id: "chat-thread-secret-typed",
      rows: "LP-263",
      place,
      reach: inThread(secret, async (window) => {
        await secretField(window).fill("lin_api_prototype");
        await window.getByRole("button", { name: "Save securely", disabled: false }).waitFor();
      }),
    },
    {
      id: "chat-thread-secret-shown",
      rows: "LP-263",
      place,
      reach: inThread(secret, async (window) => {
        await secretField(window).fill("lin_api_prototype");
        await click(window, "Show Linear API key");
        await window.getByRole("button", { name: "Show Linear API key", pressed: true }).waitFor();
      }),
    },
    {
      id: "chat-thread-secret-saved",
      rows: "LP-263",
      place,
      reach: inThread(secret, async (window) => {
        await secretField(window).fill("lin_api_prototype");
        await click(window, "Save securely");
        await window.getByText("Linear API key · Saved securely and kept private").waitFor();
      }),
    },
  ],
});
