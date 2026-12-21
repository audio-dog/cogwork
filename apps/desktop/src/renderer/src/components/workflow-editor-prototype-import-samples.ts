// PROTOTYPE — throwaway. The sample texts of the review page of an import (wayfinder ticket #1536),
// from the example documents of the Workflow model. Delete this file with the other
// workflow-editor-prototype files.

/** `valid/stacked-implement-github.md` of the examples. */
const validWorkflow = `---
name: Stacked implement
projects: each
triggers:
  - when: github.issue-has-label
    label: ready-for-agent
    filters:
      - github.blockers-have-open-pull-requests
      - github.issue-has-no-open-pull-request
works-in: worktree
---

Implement this issue on top of the open pull requests of its blockers. Use the Skill for a stack:
read the stack with \`stack-state\`, and publish with \`publish-pull-request\`.

Call \`result\` with the URL of the pull request, or with a failure and the reason.
`;

/**
 * `valid/granola-to-issue-linear.md` of the examples, as a file from a different machine: it names
 * a Project that this machine does not have, it has Full access, and it names the MCP server in a
 * code span. A Workflow of the prototype has its name.
 */
const needsServer = `---
name: Granola to Issue
projects: [cogwork, atlas]
triggers:
  - when: granola.note-generated
permission-mode: full-access
requires: [linear]
---

Read the meeting note. Find each commitment to do engineering work. For each one, search \`linear\`:

- If no issue has it, create an issue with the label \`needs-triage\`, in the team of the Project
  that the commitment is about.
- If an issue has it, write one comment on that issue with what the meeting added.

A wrong issue costs more trust than a missed one. If you are not sure, make no issue. Call
\`result\` with the list of the issues that you made or changed.
`;

/** `refused/a-transition.md` of the examples: the key \`transitions\` is not a field of a Workflow. */
const doesNotDecode = `---
name: Triage
projects: each
triggers:
  - when: github.issue-has-label
    label: needs-triage
transitions:
  - when: { role: ready-for-agent }
    hand-off: implement
---

Decide what this issue needs.
`;

export interface ImportSample {
  readonly label: string;
  readonly fileName: string;
  readonly text: string;
}

export const importSamples: ReadonlyArray<ImportSample> = [
  { label: "A valid Workflow", fileName: "stacked-implement.md", text: validWorkflow },
  {
    label: "A Workflow that needs a server that is not connected",
    fileName: "granola-to-issue.md",
    text: needsServer,
  },
  { label: "A text that does not decode", fileName: "triage.md", text: doesNotDecode },
];
