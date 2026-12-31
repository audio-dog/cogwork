# 0064 — A Workflow is one text document, and it starts a Run or sends a message to a chat thread

- **Status:** accepted
- **Date:** 2026-12-15
- **Decided in:** [#1528](https://github.com/audio-dog/cogwork/issues/1528), with the maintainer. The
  resolution comment on that ticket has the table of decisions (WM-01 to WM-70).
- **Amends:** engine ADR
  [0015](../../packages/engine/docs/adr/0015-workflows-replace-the-fixed-pipeline.md) (the working
  copy, the Workflow edit and the published revision go) and ADR
  [0019](./0019-per-workspace-operating-instructions-overrides.md) (the Operating-instructions
  package goes). Each one has a dated note.
- **Builds on:** ADRs [0006](./0006-workspace-config-trends-toward-declarative-data.md),
  [0015](./0015-one-control-store-with-engine-owned-migrations.md),
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md),
  [0060](./0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md) and
  [0063](./0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md).
- **Amended by:** ADR
  [0069](./0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md)
  (2026-12-16). In a Workflow document, the field `account` replaces the field `harness`, and its
  value is the id of a **Harness account**. The field `fallback: on | off` is new. The examples
  below have the earlier field.
- **Changes:** the glossary terms **Workflow document**, **Working copy**, **Workflow edit**,
  **Published revision**, **Diagnostic**, **Trigger and action catalog**, **Operating
  instructions**, **Work context** and **Run plan**. Each entry has a dated note.

## Context

On `main`, a Workflow is a JSON document in the Control store. An author changes a working copy
with typed edits, and the engine runs only the revision that a person published. The instructions
of a shipped template are an Operating-instructions package, which the document names.

Three facts changed the ground:

- A Workflow is now one agent (ADR 0063). Its document is a small set of settings and one text.
- An agent in Full access creates, changes and turns on a Workflow with a Tool, with no
  confirmation (ADR 0057, TO-09). So "a person publishes" is no longer a gate.
- t3code has a second feature beside its workflows: a scheduled task, which sends one prompt on a
  timer to a new thread or to one thread that continues (AU-01, AU-03, AU-04). ADR 0055 says that
  a Run always has its own thread, and that a message from a Trigger to a chat thread is only a
  message.

## Decision

### One document, with a text form

A **Workflow document** is the settings and the instructions of a Workflow. Its text form is
Markdown with YAML front matter: the settings are the front matter, and the instructions are the
body.

```markdown
---
name: Follow-up
projects: each
triggers:
  - when: github.pull-request-checks-failed
  - when: github.new-review-comment-from-person
harness: claude
permission-mode: full-access
works-in: worktree
time-limit: 2h
---

A check failed, or a person wrote a review comment on this pull request.
Correct the cause, push, and reply to each comment that you handled.
If you cannot correct it, call `result` with a failure and the reason.
```

- **The Control store is the authority.** It holds the text of the document, and the engine decodes
  the text where it reads it. The id of the Workflow and its on / off are not in the document.
- **The text form is the file of import and export.** The review page of an import stays: it marks
  the personal values, such as the Projects, the Harness and the model, and the required MCP
  servers.
- **A Workflow file in the Project folder is a later feature.** The same text form makes it
  possible with no change of the format, as an offer that a person turns on (ADR 0050).

### A Workflow starts a Run, or it sends a message

There is one system. A schedule is a Trigger, and a scheduled message is a Workflow. A Workflow has
one of two forms, and the schema of the document permits only one of them:

- **It starts a Run.** This is the default. The document has the settings of the agent: the Harness,
  the model, the Permission mode, plan mode, where the Run works, the required MCP servers, the
  time limit, the limit of Runs for one item, and the schema of the result. The body is the
  instructions.
- **It sends a message to a chat thread that exists.** The document names the thread, and the body
  is the text. The thread keeps its own Harness, model and Permission mode. Nothing starts a Run,
  so there is no result and no Park (ADR 0055). The message goes to the queue of the thread, and
  its sender is the Trigger. The Workflow can start a new Session first. In the first build, this
  form has only schedule Triggers.

A Harness, a model or a Permission mode that the document leaves empty comes from the Project, then
from the app.

### Where a Run works

- The default is a worktree, for the Repository that the Work item names (ADR 0060). A Workflow can
  select the Project folder in its place. The Run then gets no worktree, and Worktree setup does
  not run. Triage, which only reads, uses this.
- A Run with no Project works in a Scratch folder.
- A Workflow names no Repository. When the Work item names none, the default of ADR 0060 applies,
  and the agent adds a Repository to its thread with a Tool.

### A save applies to the next Run

- The **Working copy**, the **Workflow edit** and the **Published revision** go. A save sends the
  whole document with the revision that it started from, and the daemon refuses the save when a
  newer revision exists.
- A saved change applies to the next Run. Each Run records its revision, and Cogwork keeps each
  revision that a Run used. So the page of a Run shows the instructions that the Run had.
- A text that does not decode is refused at the save, with the path of each problem.
- A **Diagnostic** has two classes. One stops the Workflow: its Runs wait, and the Workflow shows
  the cause (ADR 0059). The second is advice. A capability that the Harness of the Workflow does
  not have, such as plan mode, stops the Workflow.

### Instructions are text in the document

- The **Operating-instructions package** goes. The instructions of a template are text in the
  Workflow of the person, and an update of Cogwork does not change that text.
- A long procedure that Cogwork ships, such as the procedure for a stack, is a Skill, and an update
  can change it.
- The instructions have no template language. The **Work context** is the first message of the
  thread of a Run, in one fixed shape for each item kind (ADR 0030). It has the item as Cogwork read
  it at the start, the Trigger that fired, the earlier Runs for this item with their threads, and,
  after a chain Trigger, the result of the Run that ended.
- `requires` lists only MCP servers (ADR 0054). A Workflow has no list of Skills or Tools.

### The stored Run plan goes

The session log holds the conversation, and the Run record holds the facts of the unattended work:
the Workflow and its revision, what started the Run, the Work item, the Project, the threads, the
end and the result. The table `run_plans` goes.

## Considered options

- **JSON, as on `main`.** Rejected by the maintainer. Front matter with a Markdown body is a more
  natural form for a person and for an agent, and most of a Workflow is text.
- **Files in a folder as the authority,** as in t3code. Rejected. An agent could then change a
  Workflow with a file write, outside the rule that a change needs Full access. The on / off cannot
  be in a file that an agent writes.
- **A scheduled message as a second thing of the chat.** Rejected by the maintainer. The Workflow
  system has the schedule, the on / off, the Tool and the page.
- **One form with a "destination" setting.** Rejected. A Workflow that sends a message would hold
  Run settings that mean nothing.
- **A Run inside a chat thread.** Rejected by ADR 0055: a Stop in the thread of the person would
  cancel a Run.
- **Keep the working copy and the publish step.** Rejected. The document is small, a save with a
  revision check gives the same safety against a stale write, and a Workflow that is off is the
  draft.

## Consequences

- **An edit of a Workflow that is on changes the next Run immediately.** A person who wants a draft
  turns the Workflow off, or makes a copy.
- **An update of Cogwork no longer improves the instructions of a Workflow that a person has.** A
  person takes the new template again, or Cogwork ships the improvement in a Skill.
- **An agent below Full access cannot make a scheduled message.** It asks the person.
- **The form of an edit in the editor** is for
  [the editor prototype](https://github.com/audio-dog/cogwork/issues/1536): a form control changes
  the front matter, and the body stays as the person wrote it.
- **The decoder selects the form first,** from the key `sends-to`, and then decodes that form. A
  decoder for the union of the two forms names the wrong key in its message (ran, on the research
  branch).
- **Not verified:** the decode of the text form ran on the example documents of the research branch
  `research/workflow-model-examples`. The write of the front matter from a form control did not
  run.
- **`projects` is each Project or a list of Projects** (PM-27). The list can be empty.
- **No field of the document assumes a tracker poll or an issue** (PD-16): a schedule, a meeting note, a
  Slack message or the end of a Run can start a Workflow, and a Run can work on something that is not
  code.

Proves: PD-16, PM-27
