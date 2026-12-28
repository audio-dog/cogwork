# 0057 — An agent uses a general tool first, and Output actions go

- **Status:** accepted
- **Date:** 2026-12-14
- **Decided in:** [#1527](https://github.com/audio-dog/cogwork/issues/1527), with the maintainer. The
  resolution comment on that ticket has the table of decisions (TO-01 to TO-70), the catalog of
  Cogwork Tools, and each fact with its source.
- **Replaces:** ADR [0035](./0035-freeze-output-actions-before-writing.md).
- **Amends:** ADRs [0038](./0038-a-subagent-runs-as-a-tanstack-agent-that-an-engine-tool-starts.md),
  [0045](./0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md),
  [0047](./0047-an-agent-reads-and-writes-work-item-relations-with-a-tool.md),
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md),
  [0053](./0053-the-end-of-a-turn-is-not-the-end-of-the-work.md) and
  [0054](./0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md).
  Each one has a dated note.
- **Amended by:** ADR
  [0066](./0066-an-agent-of-a-run-marks-its-comments-and-the-work-context-marks-the-access-of-an-author.md)
  (2026-12-15). Cogwork keeps one marker: an agent of a Run puts the agent mark at the end of each
  comment that it posts, because a Trigger "from a person" must not fire for that comment.
- **Builds on:** ADRs 0048,
  [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md), 0053, 0054 and
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md).
- **Changes:** the glossary terms **Tool**, **Subagent**, **Output action**, **Action plan**,
  **Action entry**, **Agent input**, **Question**, **Transition**, **Approval**, **Human
  touchpoint**, **Operation result** and **Refused result**. Each entry has a dated note. Each
  mechanism stays on `main` until the build ticket that deletes it closes.

## Context

On `main` an agent does not write to a shared system. It returns an **Operation result**, and the
Engine then does each write as an **Output action**: 23 actions for the issue tracker, the source
control provider, Slack, and Cogwork itself, under 29 catalog keys, because the six issue actions
exist for GitHub and for Linear (read in source). ADR 0048 decided that "an
outcome is a Tool": what the Engine does after a Run becomes a Tool that the agent calls during the
Run. It left the Tools to this decision.

The first answer in the grill made each Output action a Cogwork Tool. The maintainer rejected it.
A year ago an agent did better work when the system limited what it could do. Current models do
not need that, so a constraint belongs in the system that owns the thing, and an agent uses `gh` as
a person does.

The evidence:

- The shell of the agent uses the person's own `gh` and Git sign-in (SP-17), and Cogwork holds no
  rule about what an agent may do (SP-18). Both are decisions of ADR 0052.
- The guidance of Anthropic for agent harnesses (read in docs,
  [Unhobbling agent harnesses](https://claude.dev/blog/unhobbling-agent-harnesses/), 2026-12-08):
  give general tools with simple interfaces, avoid single-purpose tools that overlap, and keep a
  narrow tool only when it enforces a boundary or testing shows that it helps.
- t3code registers 102 tools and tells its agent to use its pull request tools and not the CLI of
  the host (read in source at `61ee644f`, `runtimeInstructions.ts`). That is a **borrow** that
  Cogwork does not take.
- t3code has no step with which a person approves one write. Its workflow has a question with
  choices, and its agent step has a Permission mode (read in source).

## Decision

### The order

For each thing that an agent must do, take the first answer that works:

1. **A general tool:** the shell (`git`, `gh`), or the MCP server of the vendor.
2. **A Skill:** the general tool can do the work, but the agent does not know how.
3. **A Cogwork Tool,** only when one of three rules is true.

### The three rules for a Cogwork Tool

- **Only Cogwork can do it.** The thing is Cogwork itself: a thread, a Workflow, a setting, the
  result of a Run, what the person sees.
- **Only Cogwork knows it.** The Tool needs a fact that one agent cannot see: the Claim, the Branch
  lease, the request budget, the stack across Work items.
- **Proven hard.** The agent fails from the shell, also with a Skill, and a recorded Run shows it.
  Such a Tool names its evidence, and it goes when a newer model does not need it.

The first two rules say what is possible, and they do not change with a new model. The third says
what is reliable today. The rule "a Tool for each feature" (R2 of the feature decisions) gets a
narrower meaning: the agent must be able to do what the person can do, and where a general tool
does it, Cogwork adds no Tool.

### Output actions, the Action plan and the Action entries go

| Write on `main`                                                              | What replaces it                                   |
| ---------------------------------------------------------------------------- | -------------------------------------------------- |
| Create an issue, comment, add or remove a label, close an issue              | `gh` on GitHub; the Linear MCP server on Linear    |
| Open a pull request, push, comment, request a review, post or draft a review | `git` and `gh`                                     |
| A pull request in a stack                                                    | The stack Tools of ADR 0045, with a Skill          |
| Slack: send, reply, reaction, draft reply                                    | The Slack MCP server                               |
| _Notify me_                                                                  | The Tool that tells the person                     |
| _Hand to me_                                                                 | An agent question in the thread, and the Run waits |
| _Wait for my approval_, withdraw an approval, _Stop_                         | Nothing: see "A person and a Run" below            |

A Workflow that writes to Linear or to Slack marks that MCP server as required (ADR 0054).

### The Cogwork Tools

24 Tools pass the test. The resolution comment has the table with the feature of each one.

- **Threads:** list and search, read, start, send a message, stop, update, the queue, answer an
  agent question, move to a worktree, link a Work item or a pull request, and the mark Tool.
- **The person:** tell the person, show a page, ask a question (Codex and Cursor), request a secret.
- **Cogwork itself:** preferences, MCP servers, Workflows, Runs, Work items as Cogwork knows them.
- **The result of a Run.**
- **Stacks:** `stack-state`, `publish-pull-request`, `restack-pull-request`.

An agent can use the thread Tools on each thread of the person, inside the limits of ADR 0054. A
Tool that creates, changes, or turns on a Workflow works only for a thread in Full access that is
not in plan mode, and Cogwork adds no confirmation.

These go: the relation Tool and the filing Tool of ADR 0047 (the relation procedure becomes a
Skill), the merge Tool and the review Tool of ADR 0054, `verify-publication`, `issue-search`,
`pull-request`, and the one Tool for each Subagent of ADR 0038.

### The result of a Run

- The agent gives the result with the `result` Tool: a value or a failure, and a list of problems
  with the environment. The Tool checks the value in the call, so the agent corrects it in the same
  turn. The **Refused result** goes.
- The check that the Engine did after the Run is a part of this Tool. A failed result is always
  accepted. An agent can give a new result until the Run ends, and the last one counts.
- The Tool is only in a thread whose work a Trigger or a parent agent started. A thread that a
  person started never gets it.
- When each thread of a Run is idle and the agent gave no result, Cogwork sends a reminder. After 2
  reminders, the Run ends as failed with the cause "the agent gave no result".
- A Tool failure with a retry time does not end the Run by itself. The agent decides: other work,
  the shell, or a failed result that carries the time.

### A person and a Run

- **The Approval of a Workflow goes.** Cogwork respects the Permission mode of an agent step with no
  exception (ADR 0052), and it adds no approval of its own. A step in Supervised asks before each
  command and waits with no timer. The person sets the balance with the mode of the step, the
  permission rules of the Harness, and plan mode.
- **The Question of a Workflow goes.** The instructions of the Workflow, or the Work item, tell the
  agent what to decide and what to do. When a Workflow needs a value from the agent, that value is a
  field of the result. [#1528](https://github.com/audio-dog/cogwork/issues/1528) decides if a
  Workflow has steps that depend on such a value.

### A write runs only once

A Cogwork Tool that writes sets a state and reads the authority first, so "already so" is a success.
Cogwork keeps no write record, no marker in a comment, and no write key. Cogwork cannot make a `gh`
command run only once. The instructions hold that: for example, an agent does not post a comment
that repeats one that is there.

## Considered options

- **Each Output action becomes a Cogwork Tool.** Rejected by the maintainer. It keeps the Engine
  between the agent and each system, and the author of a narrow Tool decides in advance what the
  agent can do.
- **A fourth rule: a Tool that enforces a boundary.** Rejected. The shell is always open, so a
  check holds only where the Tool is the only path, and that is the first rule.
- **A fourth rule: a Tool that works the same on GitHub and Linear.** Rejected. It brings back each
  issue Tool, and the agent knows the tracker of its Work item.
- **A fourth rule: a Tool that saves calls.** Rejected. It permits each convenience Tool.
- **A Workflow author marks a Tool as "ask first".** Rejected. The Permission mode is the one
  control, and after this decision a write is a command that the Harness asks about.
- **Keep the relation Tool.** Rejected. No Run shows a failure from the shell. The problem is
  knowledge: the GitHub dependency API takes the database id of an issue.
- **No result: fail immediately, or wait for a person.** Rejected. A reminder costs one short turn
  and keeps the work. t3code sends 2 reminders and then fails the step (read in source).

## Consequences

- **A duplicate is possible.** After a crash, an agent can post a comment a second time. The
  bundled instructions become more specific, and the Workflows spec lists them.
- **The form that changes a draft before the write goes.** A person declines with a note, or
  replies in the thread, and the agent writes again.
- **Cogwork ships Skills:** the procedure for a stack, and the procedure for relations.
- **A Tool of the third rule is temporary.** None exists today: the stack Tools pass the second
  rule, because a Run that joins two stacks changes the branches of other Work items.
- **The earlier decisions change in these parts.** ADR 0047: the agent decides each relation and
  writes it during the Run, with a Skill and not a Tool, and the filing Tool goes. ADR 0054: an
  agent merges a pull request and submits a review with `gh`, so the Permission mode applies to a
  merge on each Harness. ADR 0045: the agent verifies the publication with the `result` Tool.
  ADR 0038: a parent starts a second agent with the thread Tools. ADR 0048, decision 3: an outcome
  is work that the agent does during the Run, and a Tool only by this test.
- **Deletion is part of the build.** The ticket that replaces a mechanism deletes it:
  the action registry and its four modules, the Action plan with its two Control store tables, the
  write markers, the plan RPCs, the Operation result schema and its decoder, and the parks
  `write-failed`, `draft-outcome-unknown`, `awaiting-approval` and `handed-to-you`.
  [#1532](https://github.com/audio-dog/cogwork/issues/1532) has the list.
- **How a Tool reaches a Harness** is ADR
  [0058](./0058-the-daemon-serves-the-cogwork-tools-from-one-mcp-endpoint.md).

Proves: FS-R2, TO-01, TO-03, TO-70
