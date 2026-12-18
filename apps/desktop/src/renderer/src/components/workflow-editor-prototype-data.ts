// PROTOTYPE — throwaway mock data for the Workflow editor prototype (wayfinder ticket #1536): the
// Workflow documents as text, the MCP servers, the mention catalog, and the chat threads that a
// message Workflow sends to. Nothing here reads the daemon. Delete this file with the other
// workflow-editor-prototype files.

import { chatThreads, projects } from "./layout-prototype-data";

export interface WorkflowFixture {
  readonly id: string;
  readonly text: string;
  readonly revision: number;
  readonly on: boolean;
  /** `null`: the Workflow has no Run yet. */
  readonly lastRun: string | null;
}

const triage = `---
name: Triage
projects: each
triggers:
  - when: github.issue-has-label
    label: needs-triage
  - when: github.new-comment-from-person
    label: needs-info
works-in: project
---

Decide what this issue needs. Read the issue and the code. Do not change a file.

- If an agent can do the work, write a comment with the plan. Add the label \`ready-for-agent\`.
- If you need an answer from the reporter, ask one question in a comment. Add the label \`needs-info\`.
- If a person must decide, write the reason in a comment. Add the label \`ready-for-human\`.
- If the work must not be done, write the reason in a comment, and close the issue.

In each case, remove the label \`needs-triage\`. Use \`gh\`. Do not post a comment that repeats one
that is there. If you cannot decide, call \`result\` with a failure and the reason.
`;

const implement = `---
name: Implement
projects: each
# The second filter ends the work: an open pull request stops the match.
triggers:
  - when: github.issue-has-label
    label: ready-for-agent
    filters:
      - github.issue-not-blocked
      - github.issue-has-no-open-pull-request
works-in: worktree
result:
  type: object
  required: [pull-request]
  properties:
    pull-request: { type: string }
    remaining-work: { type: string }
---

Implement this issue on the branch of this worktree. Use the Skill \`tdd\`. Run the checks of the
Project before you push. Push the branch, and open a pull request with \`publish-pull-request\`.
The pull request body says \`Closes\` and the issue.

If a part of the work is not in this pull request, file one issue for it with \`gh issue create\`
and the label \`needs-triage\`.

Call \`result\` with the URL of the pull request. If you cannot open a pull request, call \`result\`
with a failure and the reason.
`;

const review = `---
name: Review
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Implement
harness: codex
works-in: worktree
result:
  type: object
  required: [verdict]
  properties:
    verdict: { enum: [approved, changes-requested] }
    findings: { type: array, items: { type: string } }
---

A different agent implemented this issue. Its result is in the Work context. Review the diff of
the pull request against the issue. Do not change a file.

Call \`result\` with your verdict and your findings.
`;

const correctTheFindings = `---
name: Correct the findings
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Review
    where: { verdict: changes-requested }
works-in: worktree
---

Read the result of the review in the Work context. Correct each finding, and push.
`;

const followUp = `---
name: Follow-up
projects: each
triggers:
  - when: github.pull-request-checks-failed
  - when: github.pull-request-conflicts-with-base
  - when: github.new-review-comment-from-person
  - when: github.new-finding-from-bot
    bot: cursor[bot]
works-in: worktree
---

A check failed, the branch has a conflict, or a review comment arrived on this pull request.
Correct the cause, and push. Reply to each comment that you handled.

If the cause is outside this pull request, do not report success. Call \`result\` with a failure and
the reason.
`;

const granolaToIssue = `---
name: Granola to Issue
projects: each
triggers:
  - when: granola.note-generated
requires: [linear]
---

Read the meeting note. Find each commitment to do engineering work. For each one, search \`linear\`:

- If no issue has it, create an issue with the label \`needs-triage\`, in the team of the Project
  that the commitment is about.
- If an issue has it, write one comment on that issue with what the meeting added.

A wrong issue costs more trust than a missed one. If you are not sure, make no issue. Call
\`result\` with the list of the issues that you made or changed.
`;

const morningSummary = `---
name: Morning summary
triggers:
  - when: schedule.daily
    at: "09:00"
    weekdays: [1, 2, 3, 4, 5]
sends-to: t-layout
new-session: true
---

List the pull requests of this Project that wait for my review.
`;

const escalate = `---
name: Escalate
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Review
    where: { verdict: rejected }
---

Tell the person with \`tell-person\` that the review rejected the pull request.
`;

const retro = `---
name: Retro
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Implement
    result: failure
  - when: cogwork.run-ended
    workflow: Follow-up
    result: failure
harness: cursor
plan-mode: true
works-in: project
---

A Run failed. Its thread is in the Work context. Find the cause. If a change to the instructions
of the Workflow prevents it, write the change as a plan.
`;

const verifyAPullRequest = `---
name: Verify a pull request
projects: [cogwork]
triggers:
  - when: github.new-pull-request
  - when: github.new-commit
works-in: worktree
time-limit: 1h
runs-per-item: 20
result:
  type: object
  required: [passed]
  properties:
    passed: { type: boolean }
    evidence: { type: string }
---

Verify this pull request in the real app. Read the ticket that the pull request closes, and find
its Scenario. Build the app, and run \`pnpm scenarios:prove\` for that Scenario. It starts the app on
its own Data folder. If the app reports an error, read it in \`sentry\`.

Post one comment on the pull request with the result and the evidence. Call \`result\` with
\`passed\` and the path of the evidence.
`;

/**
 * What each document shows: Implement has a comment in the front matter. Granola to Issue requires
 * an MCP server that is not connected. Morning summary is the message form. Escalate has a match
 * that the result cannot have, and Retro has plan mode on Cursor: a Diagnostic stops each of the
 * two. Follow-up has advice (Retro starts after it, and it declares no result). Verify a pull
 * request is off, and its instructions name an MCP server that `requires` does not list.
 */
export const workflowFixtures: ReadonlyArray<WorkflowFixture> = [
  { id: "triage", text: triage, revision: 4, on: true, lastRun: "12m ago" },
  { id: "implement", text: implement, revision: 7, on: true, lastRun: "9m ago" },
  { id: "review", text: review, revision: 2, on: true, lastRun: "31m ago" },
  { id: "correct-the-findings", text: correctTheFindings, revision: 1, on: true, lastRun: "2h ago" },
  { id: "follow-up", text: followUp, revision: 3, on: true, lastRun: "4m ago" },
  { id: "granola-to-issue", text: granolaToIssue, revision: 2, on: true, lastRun: "Yesterday" },
  { id: "morning-summary", text: morningSummary, revision: 1, on: true, lastRun: "09:00" },
  { id: "escalate", text: escalate, revision: 1, on: true, lastRun: null },
  { id: "retro", text: retro, revision: 2, on: true, lastRun: "1h ago" },
  { id: "verify-a-pull-request", text: verifyAPullRequest, revision: 5, on: false, lastRun: "3d ago" },
];

/** The text of a new Workflow. The instructions are empty, so the first save needs them. */
export const newWorkflowText = {
  run: `---
name: New Workflow
projects: each
triggers:
  - when: github.issue-has-label
    label: ready-for-agent
works-in: worktree
---

`,
  message: `---
name: New message
triggers:
  - when: schedule.daily
    at: "09:00"
    weekdays: [1, 2, 3, 4, 5]
sends-to: t-layout
---

`,
};

export type McpServerState = "ready" | "not-connected" | "needs-sign-in";

export interface McpServer {
  readonly name: string;
  readonly label: string;
  readonly state: McpServerState;
  readonly tools: ReadonlyArray<string>;
}

export const mcpServers: ReadonlyArray<McpServer> = [
  {
    name: "linear",
    label: "Linear",
    state: "not-connected",
    tools: ["list_issues", "get_issue", "save_issue", "save_comment"],
  },
  {
    name: "github",
    label: "GitHub",
    state: "ready",
    tools: ["search_code", "get_pull_request", "list_check_runs"],
  },
  {
    name: "granola",
    label: "Granola",
    state: "ready",
    tools: ["get_meetings", "get_meeting_transcript", "search_meetings"],
  },
  {
    name: "sentry",
    label: "Sentry",
    state: "needs-sign-in",
    tools: ["search_issues", "get_issue_details", "search_events"],
  },
  {
    name: "slack",
    label: "Slack",
    state: "ready",
    tools: ["slack_send_message", "slack_read_thread", "slack_search_public"],
  },
];

export const mcpServerStateLabels: Readonly<Record<McpServerState, string>> = {
  ready: "Ready",
  "not-connected": "Not connected",
  "needs-sign-in": "Needs sign-in",
};

export type MentionKind = "tool" | "skill" | "server";

export interface Mention {
  readonly kind: MentionKind;
  readonly name: string;
  readonly description: string;
  /** The text that goes into the instructions. */
  readonly insert: string;
}

export interface MentionGroup {
  readonly kind: MentionKind;
  readonly label: string;
  readonly mentions: ReadonlyArray<Mention>;
}

const mention = (kind: MentionKind, name: string, description: string): Mention => ({
  kind,
  name,
  description,
  insert: `\`${name}\``,
});

export const mentionGroups: ReadonlyArray<MentionGroup> = [
  {
    kind: "tool",
    label: "Cogwork Tools",
    mentions: [
      mention("tool", "result", "End the Run with a value or a failure"),
      mention("tool", "thread-start", "Start a second thread"),
      mention("tool", "thread-send", "Send a message to a thread"),
      mention("tool", "tell-person", "Send a notification to the person"),
      mention("tool", "ask-person", "Ask the person, and wait for the answer"),
      mention("tool", "publish-pull-request", "Push the branch, and open or update the pull request"),
      mention("tool", "workflows", "List, read, create and change Workflows"),
      mention("tool", "runs", "Start, list, read and stop Runs"),
      mention("tool", "projects", "List and read Projects"),
      mention("tool", "settings", "Read and change the settings"),
    ],
  },
  {
    kind: "skill",
    label: "Skills",
    mentions: [
      mention("skill", "stack", "Work on a stack of pull requests"),
      mention("skill", "relations", "Read the blockers and the parents of an issue"),
      mention("skill", "tdd", "Write the test first"),
      mention("skill", "diagnosing-bugs", "Find the cause of a bug before the correction"),
    ],
  },
  {
    kind: "server",
    label: "MCP servers",
    mentions: mcpServers.map((server) =>
      mention("server", server.name, `${server.tools.length} tools: ${server.tools.join(", ")}`),
    ),
  },
];

const mentions = mentionGroups.flatMap((group) => group.mentions);

/** The catalog entry with this name: a Cogwork Tool, a Skill, or an MCP server. */
export const mentionNamed = (name: string) => mentions.find((candidate) => candidate.name === name);

const codeSpans = /`([^`\n]+)`/g;

/** The catalog entries that the instructions name in a code span, such as `result` or `linear`. */
export const mentionsIn = (body: string): ReadonlyArray<Mention> => {
  const names = new Set(Array.from(body.matchAll(codeSpans), (match) => match[1]));
  return mentions.filter((candidate) => names.has(candidate.name));
};

export interface MessageThread {
  readonly id: string;
  readonly title: string;
  readonly project: string | null;
}

/** The chat threads that a Workflow of the message form can send to. */
export const messageThreads: ReadonlyArray<MessageThread> = chatThreads
  .filter((thread) => thread.shelf === "pinned" || thread.shelf === "active")
  .slice(0, 6)
  .map((thread) => ({ id: thread.id, title: thread.title, project: thread.project }));

export const projectNames: ReadonlyArray<string> = projects.map((project) => project.name);
