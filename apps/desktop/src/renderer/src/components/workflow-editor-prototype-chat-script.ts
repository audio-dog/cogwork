// PROTOTYPE — throwaway. The scripted chat thread "Review each agent pull request" of the Workflow
// editor prototype (wayfinder ticket #1536): the chat agent creates and edits Workflows with the
// `workflows` Tool (WM-70). The fixtures have "Review", "Correct the findings" and "Escalate", so
// this thread makes Workflows with different names. Delete this file with the other
// workflow-editor-prototype files.

import { createChat } from "@shadcn/helpers/tanstack-ai";

import type { ThreadScript } from "./layout-prototype-chat-scripts";
import { defaultDetails } from "./layout-prototype-chat-scripts-other-threads";
import { at, tool } from "./layout-prototype-chat-scripts-steps";
import type { WorkflowSummary } from "./workflow-editor-prototype-context";
import { workflowFixtures } from "./workflow-editor-prototype-data";
import { diagnosticsOf } from "./workflow-editor-prototype-document-check";
import { readWorkflow } from "./workflow-editor-prototype-document-read";

export const workflowsThreadId = "t-workflows";

const reviewName = "Security review";
const correctName = "Correct the security findings";
const escalateName = "Escalate a security rejection";

const reviewText = `---
name: ${reviewName}
projects: [cogwork]
triggers:
  - when: cogwork.run-ended
    workflow: Implement
    result: value
harness: codex
works-in: worktree
result:
  type: object
  required: [verdict]
  properties:
    verdict: { enum: [approved, changes-requested] }
    findings: { type: array, items: { type: string } }
---

A different agent implemented this issue. Its result is in the Work context, with the URL of the
pull request. Review the diff of the pull request for security problems: a secret in the code,
input that the code does not check, and a permission that is wider than the work needs. Do not
change a file.

Call \`result\` with your verdict and your findings.
`;

/** Turn 3: the instructions get one more sentence. */
const reviewStrictText = reviewText.replace(
  "needs. Do not\nchange a file.",
  "needs. Request\nchanges when a change of behaviour has no test that fails without it. Do not change a file.",
);

const correctText = `---
name: ${correctName}
projects: [cogwork]
triggers:
  - when: cogwork.run-ended
    workflow: ${reviewName}
    where: { verdict: changes-requested }
works-in: worktree
---

Read the result of the security review in the Work context. Correct each finding on the branch of
the pull request, and push. Reply on the pull request with what you changed.
`;

const escalateText = `---
name: ${escalateName}
projects: [cogwork]
triggers:
  - when: cogwork.run-ended
    workflow: ${reviewName}
    where: { verdict: rejected }
works-in: project
---

Tell the person with \`tell-person\` that the security review rejected the pull request. Give the
URL of the pull request and the findings.
`;

const implement = workflowFixtures.find((fixture) => fixture.id === "implement");

const listedWorkflows = workflowFixtures.map((fixture) => ({
  name: readWorkflow(fixture.text).view?.name ?? fixture.id,
  on: fixture.on,
  revision: fixture.revision,
}));

/** What a read of the last Workflow gives: the match names a value that the result cannot have. */
const escalateDiagnostics = diagnosticsOf(escalateText, [reviewStrictText]).map((diagnostic) => ({
  class: diagnostic.class,
  message: diagnostic.message,
}));

const escalateProblem = escalateDiagnostics[0]?.message ?? "";

const created = { revision: 1, on: false, diagnostics: [] };

const workflowsChat = createChat({
  now: "2026-12-14T17:00:00.000Z",
  messageIdPrefix: "workflows",
  toolCallIdPrefix: "workflows-call",
})
  .user(
    "When Implement opens a pull request, I want a second agent to review it for security problems. Use Codex for the review.",
    { id: "workflows-u1", metadata: at(0) },
  )
  .assistant(
    ({ writer }) => {
      writer.reasoning(
        "A Workflow can start when a Run of a different Workflow ends. Look at the Workflows that are there, then at the result that Implement gives.",
      );
      tool(writer, "workflows", {
        input: { action: "list" },
        output: { workflows: listedWorkflows },
        runMs: 500,
      });
      tool(writer, "workflows", {
        input: { action: "read", workflow: "Implement" },
        output: {
          text: implement?.text ?? "",
          on: implement?.on ?? true,
          revision: implement?.revision ?? 1,
          diagnostics: [],
        },
        runMs: 700,
      });
      tool(writer, "workflows", {
        input: { action: "create", text: reviewText },
        output: created,
        runMs: 900,
      });
      writer.text(
        `I made the Workflow **${reviewName}**, and it is off. When you turn it on, a Run starts each time a Run of Implement ends with a result, and Codex does the review.`,
      );
    },
    { id: "workflows-a1", metadata: at(1) },
  )
  .user("Good. If the review asks for changes, send it back to be corrected.", {
    id: "workflows-u2",
    metadata: at(3),
  })
  .assistant(
    ({ writer }) => {
      tool(writer, "workflows", {
        input: { action: "read", workflow: reviewName },
        output: { text: reviewText, on: false, revision: 1, diagnostics: [] },
        runMs: 600,
      });
      writer.reasoning(
        `${reviewName} declares a result with the field verdict. A match on verdict starts the correction only when the review asks for changes.`,
      );
      tool(writer, "workflows", {
        input: { action: "create", text: correctText },
        output: created,
        runMs: 900,
      });
      writer.text(
        `${reviewName} declares a result with the field \`verdict\`, so the new Workflow has a match on it. I made **${correctName}**: a Run starts when a Run of ${reviewName} ends with \`verdict\` \`changes-requested\`. It is off.`,
      );
    },
    { id: "workflows-a2", metadata: at(4) },
  )
  .user("Make the review stricter about tests, and turn both on.", {
    id: "workflows-u3",
    metadata: at(6),
  })
  .assistant(
    ({ writer }) => {
      tool(writer, "workflows", {
        input: { action: "replace", workflow: reviewName, revision: 1, text: reviewStrictText },
        output: { revision: 2, on: false, diagnostics: [] },
        runMs: 900,
      });
      tool(writer, "workflows", {
        input: { action: "turn-on", workflow: reviewName },
        output: { on: true },
        runMs: 600,
      });
      tool(writer, "workflows", {
        input: { action: "turn-on", workflow: correctName },
        output: { on: true },
        runMs: 600,
      });
      writer.text(
        `${reviewName} now asks for changes when a change of behaviour has no test. The two Workflows are on.`,
      );
    },
    { id: "workflows-a3", metadata: at(7) },
  )
  .user("One more: when the review rejects the pull request, tell me.", {
    id: "workflows-u4",
    metadata: at(9),
  })
  .assistant(
    ({ writer }) => {
      tool(writer, "workflows", {
        input: { action: "create", text: escalateText },
        output: created,
        runMs: 900,
      });
      tool(writer, "workflows", {
        input: { action: "read", workflow: escalateName },
        output: { text: escalateText, on: false, revision: 1, diagnostics: escalateDiagnostics },
        runMs: 600,
      });
      writer.text(
        `I made **${escalateName}**, but a Diagnostic stops it: ${escalateProblem}. The result of ${reviewName} has only \`approved\` and \`changes-requested\`.\n\nWhich do you want?\n\n1. Add \`rejected\` to the result of ${reviewName}, and tell its agent when to use it.\n2. Match on \`changes-requested\`.`,
      );
    },
    { id: "workflows-a4", metadata: at(10) },
  );

export const workflowsScript = (): ThreadScript => ({
  chat: workflowsChat,
  openWith: 0,
  shownTurns: 10,
  annotations: {
    "workflows-a1": { workedMs: 21_000 },
    "workflows-a2": { workedMs: 14_000 },
    "workflows-a3": { workedMs: 12_000 },
    "workflows-a4": { workedMs: 11_000 },
  },
  notices: [],
  details: {
    changes: { files: 0, additions: 0, deletions: 0 },
    contextWindow: { usedTokens: 18_000, maxTokens: 200_000 },
    usageLimits: defaultDetails.usageLimits,
  },
});

const named = (workflows: ReadonlyArray<WorkflowSummary>, name: string) =>
  workflows.find((workflow) => workflow.name === name);

/**
 * The number of turns of the thread whose Workflows are there. The session of a thread starts
 * again when a person leaves the chat (for example with "Open in the editor"), so the thread opens
 * with the turns that the Workflows show, not at its start.
 */
export const workflowsTurnsDone = (workflows: ReadonlyArray<WorkflowSummary>) => {
  const review = named(workflows, reviewName);
  const correct = named(workflows, correctName);
  const turns = [
    review !== undefined,
    correct !== undefined,
    review?.text === reviewStrictText && review.on && correct?.on === true,
    named(workflows, escalateName) !== undefined,
  ];
  const firstOpen = turns.indexOf(false);
  return firstOpen < 0 ? turns.length : firstOpen;
};
