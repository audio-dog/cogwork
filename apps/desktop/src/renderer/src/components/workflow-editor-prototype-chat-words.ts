// PROTOTYPE — throwaway. The words for the settings of a Workflow document, as the cards of the chat
// thread and the review page of an import say them (wayfinder ticket #1536). Delete this file with
// the other workflow-editor-prototype files.

import { harnessOf, permissionModes } from "./workflow-editor-prototype-catalog";
import type { MessageThread } from "./workflow-editor-prototype-data";
import type { WorkflowView } from "./workflow-editor-prototype-document-read";

export const harnessWords = (view: WorkflowView) => {
  if (view.harness === null) return view.model === null ? "The default Harness" : view.model;
  const harness = harnessOf(view.harness);
  const model = harness.models.find((candidate) => candidate.key === view.model)?.label ?? view.model;
  return model === null ? harness.label : `${harness.label}, ${model}`;
};

export const permissionModeWords = (view: WorkflowView) =>
  permissionModes.find((candidate) => candidate.key === view.permissionMode)?.label ??
  "The default Permission mode";

export const worksInWords = (view: WorkflowView) => {
  if (view.worksIn === "worktree") return "In a worktree";
  if (view.worksIn === "project") return "In the Project folder";
  return "In the default place";
};

export const projectsWords = (view: WorkflowView) =>
  view.projects === "each" ? "Each Project" : view.projects.join(", ");

/** One line with the settings that the document has. A setting that it does not have is not in the line. */
const agentSettingsLine = (view: WorkflowView) =>
  [
    harnessWords(view),
    ...(view.permissionMode === null ? [] : [permissionModeWords(view)]),
    ...(view.planMode ? ["Plan mode"] : []),
    ...(view.worksIn === null ? [] : [worksInWords(view)]),
    projectsWords(view),
  ].join(" · ");

const messageSettingsLine = (view: WorkflowView, threads: ReadonlyArray<MessageThread>) => {
  const thread = threads.find((candidate) => candidate.id === view.sendsTo);
  const target = `Sends to ${thread?.title ?? view.sendsTo ?? "a chat thread"}`;
  return view.newSession ? `${target} · New Session first` : target;
};

/** The agent of a Workflow that starts a Run, or the chat thread of one that sends a message. */
export const settingsLine = (view: WorkflowView, threads: ReadonlyArray<MessageThread>) =>
  view.form === "message" ? messageSettingsLine(view, threads) : agentSettingsLine(view);

/** The first paragraph of the instructions, as one line of text. */
export const firstParagraph = (body: string) =>
  (body.trim().split(/\n\s*\n/, 1)[0] ?? "").replace(/\s*\n\s*/g, " ");
