# 0063 — A Workflow is one agent, and a chain of Workflows is a Trigger

- **Status:** accepted
- **Date:** 2026-12-15
- **Decided in:** [#1528](https://github.com/audio-dog/cogwork/issues/1528), with the maintainer. The
  resolution comment on that ticket has the table of decisions (WM-01 to WM-70) and each fact with
  its source.
- **Amends:** engine ADR
  [0015](../../packages/engine/docs/adr/0015-workflows-replace-the-fixed-pipeline.md) (a Workflow
  no longer has Operations, Transitions, Hand-offs or Fan-out). It has a dated note.
- **Builds on:** ADRs
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md),
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md),
  [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) and
  [0059](./0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md).
- **Changes:** the glossary terms **Workflow**, **Operation**, **Transition**, **Hand-off**,
  **Fan-out**, **Lineage**, **Hop** and **Sweep**. Each entry has a dated note. Each mechanism and its entry
  stay on `main` until the build ticket that replaces the mechanism closes. **Sweep** is gone.

## Context

The feature decision AU-05 says that Cogwork must have "Workflows with agent steps, code steps,
questions". It left the form open. The facts:

- **`main`.** A Workflow document has Operations, and each Run does one Operation. A Transition
  routes on the answers of the agent, and it can hand the Work item to a second Operation. Of the
  eleven shipped templates, one uses a Hand-off (the Slack review) and one uses Fan-out (Granola to
  Issue). The ten Workflows of the maintainer are one agent each (read in source, and in the Control
  store of the maintainer).
- **t3code.** A workflow is a TypeScript program with `agent`, `step` and `ask` calls, which the
  server runs again from the top after a restart. It is off by default, and an agent needs a Skill
  of 392 lines to write one (read in source and docs).
- **Prior art.** Cursor, Codex, Claude Code, Copilot, Devin, Factory, OpenHands, Symphony and GitHub
  Agentic Workflows define an automation as a list of Triggers, one prompt, Tools and limits. This
  is a **convergence**, not a standard. Each product with explicit steps uses code. No product
  declares the steps of agents as data (read in docs).
- **The earlier decisions.** The agent does each write during the Run (ADR 0057), so a Transition
  has no Output action to select. The Question of a Workflow went with it. An agent can start a
  thread for a second agent, and read its result, with the thread Tools.

"More than one agent" is three different things. An agent can direct agents. Workflows can follow
one another. A document can hold a list of steps that the engine runs. Only the third needs a
second level of rules inside a Run: a retry of a step, a time limit of a step, a Park at a step.
That second level is the area where `main` had its stalls (ADR 0059).

## Decision

### A Workflow is one agent

A **Workflow** is its Triggers, one set of instructions, and the settings of one agent. It has no
steps that the engine runs. The **Operation**, the **Transition**, the **Hand-off** and the
**Fan-out** go.

The agent does the three kinds of step of AU-05 itself:

- **An agent step.** The agent starts a second thread with the `thread-start` Tool, also in plan
  mode or on a different Harness, and it reads the result.
- **A code step.** The agent runs a script from the shell. A script can start threads in a fixed
  order with the Cogwork CLI.
- **A question to a person.** The agent asks, the Run waits, and the question shows in "Needs you"
  (ADR 0054).

Workflows also connect through what they make, as on `main`. Triage sets a label, and that label
starts Implement.

### A chain of Workflows is a Trigger

The Trigger catalog gets one entry: **a Run of a Workflow ended** (`cogwork.run-ended`). It gives a
chain with a fixed order, and it adds no rule inside a Run.

- It is an occurrence. It fires one time when a Run of the named Workflow ends with a result.
- By default it fires only for a result with a value. It can name a failed result instead.
- **A match on the result.** The Workflow that ends declares the fields of its result in its
  document, as JSON Schema. The Trigger can name fields of the result, each with the value that the
  field must have. All named fields must be equal. A match has no expression and no "or": a second
  Trigger gives the "or".
- The new Run gets the same Work item, read again, with the result and the thread of the Run that
  ended.
- Each link is its own Run, with its own thread, its own Claim and its own Park. The Claim is free
  between two links.
- The engine derives the occurrence from the Run record in the Control store, so a daemon restart
  does not lose it.

A loop is permitted, for example review, correct, review. One limit stops each loop: one Workflow
gets at most 5 Runs for one Work item in 24 hours, and at most 5 Runs in one chain that has no Work
item (ADR [0065](./0065-a-run-ends-with-one-value-of-a-closed-set-and-one-limit-stops-a-loop.md)).

### The Run record names what started the Run

The starter of a Run is one of four: a Trigger event, a Run that ended, a person ("Run now" or "Try
again"), or Cogwork (a retry time that the agent gave). The **Lineage**, the **Hop** and the hop cap
go. A chain is the sequence of Runs that the starters give.

### The room for a list of steps stays

A list of steps in one Workflow is a later feature. Three things keep it possible:

- The settings of the agent and the instructions are one unit of the document. A later form can hold
  a list of these units, and a Workflow of today is a list of one.
- A Run already points at one or more threads (ADR 0055).
- Nothing is released, so a change of the format costs no migration.

## Considered options

- **A list of steps as data in one Workflow,** which the engine runs in order in one Run. Not now.
  It gives one document for the chain and one Claim through the chain. It costs about 12 more
  decisions about a Run, a fixed chain needs branches soon, and a branch is the Transition that ADR
  0057 removed. No Workflow of the maintainer and no shipped template needs it. `product.md`: "Leave
  room for the user who is not here yet; build for the one who is."
- **A Workflow as a code file,** as in t3code. Rejected. It is executable configuration (**Data over
  code**, ADR 0006), and it needs rules for replay. Each product that has it needs a long Skill for
  the agent that writes it.
- **One agent with no chain Trigger.** Rejected by the maintainer. A user who wants a fixed order
  then has only the judgment of the agent.
- **A match with expressions.** Rejected. A list of fields that must be equal is data, and the
  editor can offer the values from the schema of the result.

## Consequences

- **The order inside one Workflow is the judgment of the agent.** A script, or a chain of
  Workflows, holds an order that must not change.
- **The context of the first agent grows** with each result that it reads. A chain of Workflows
  gives each agent a new context.
- **A thread that an agent starts cannot have a broader Permission mode than its parent** (ADR
  0054). A chain of Workflows gives each agent its own mode.
- **The Slack review template of `main`** becomes one agent, or two Workflows with the chain
  Trigger. **Granola to Issue** becomes one agent that makes each issue itself.
- **The Trigger entry `schedule.sweep` goes,** with the Staleness sweep template, which was its only
  user. A Workflow with a schedule Trigger, whose agent lists the items itself, does that work.
- **The match reads only the fields at the top level of the result** that hold a text, a number or
  a yes-or-no value.
- **Not verified:** the chain Trigger did not run. A small test proved the schema part: Effect 4.2.1
  made a check from a JSON Schema, accepted a correct result, and refused three wrong ones with the
  path of the wrong field (ran).

Proves: WM-08
