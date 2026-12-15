# 0053 — The end of a turn is not the end of the work

- **Status:** accepted
- **Date:** 2026-12-10
- **Decided in:** [#1526](https://github.com/audio-dog/cogwork/issues/1526), with the maintainer. The
  resolution comment on that ticket has the table of decisions, and
  [a second comment](https://github.com/audio-dog/cogwork/issues/1526#issuecomment-7599454229) has
  the full list of what the chat and the AFK system share.
- **Builds on:** ADR
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md). ADR 0052
  ([#1716](https://github.com/audio-dog/cogwork/pull/1716)) decides the approval request that waits
  with no person.
- **Amended by:** ADR
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md)
  (2026-12-10). The activity is a value of a thread, not of a session: a Session is now the
  conversation of one Harness inside a thread.
- **Amended by:** ADR [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md)
  (2026-12-14). It decides the Tool that gives the result of a Run, and what Cogwork does when a
  thread of a Run is idle with no result: 2 reminders, then the Run ends as failed.
- **Amended by:** ADR [0061](./0061-the-harness-interaction-module-owns-the-harness-process-of-a-thread.md)
  (2026-12-15). The Harness interaction module owns the Harness process, and it sets no time limit
  on background work: the time limit of a Run is the only one.
- **Changes:** the glossary terms **Operation result**, **Run completion**, **Approval** and
  **Question**. Each entry has a dated note. The mechanism stays on `main` until the build ticket
  that replaces it closes.

## Context

Today a Run is done when the Harness stream ends. Cogwork gives the schema of the **Operation
result** to the Harness, and the Engine reads the result from the last event of the stream.

That fails when an agent leaves background work. An agent that waits for background work ends its
turn, and the Harness starts a new turn when the work reports.

- In [#1572](https://github.com/audio-dog/cogwork/issues/1572), an agent started three review
  Subagents in the background and ended its turn. Claude Code then sent
  `[structured-output-enforce] You MUST call the StructuredOutput tool`. The agent returned `stuck`,
  and the review came back 12 minutes later, after the Run was closed.
- That text is in the binary of Claude Code 2.1.337 (ran: a search of the binary). It is not in
  Cogwork and not in TanStack AI (read in source). Claude Code applies it when a turn ends with no
  result, so Cogwork cannot delay it.
- A Codex turn can also end while a command runs (ran, in
  [#1520](https://github.com/audio-dog/cogwork/issues/1520)).
- [#1576](https://github.com/audio-dog/cogwork/pull/1576) turned off background tasks in Claude
  Code. The maintainer closed it: a flag in one Harness is not a design for every Harness.

The reference is t3code (read in source at `61ee644f`). Each of its adapters maps the events of its
provider into one list of pending background work. A thread with such work stays "Working". The
report of the work starts a **wake turn**. The agent tool `t3_background_wait` does not block: it
marks the work that the agent waits for. A workflow agent step returns its result with the tool
`t3_submit_output`.

The first draft of this decision mixed two systems. It designed the result of a Run that a Trigger
starts as a part of the chat. The decision below keeps them apart.

## Decision

### Two systems on one shared layer

- **The shared layer is Harness interaction.** The same Harness adapters run a chat thread and a
  Run that a Trigger starts. A turn, a steer, a stop, a request from the agent, background work and
  the wake turn work the same way in the two.
- **The chat** has a person. It has no end and no result: the person reads the timeline.
- **The AFK system** has a Trigger and no person. It must have an end, and it returns a value.

A session has one of three starters: a person, a Trigger, or an agent that starts a thread for a
second agent. A decision for one system does not apply to the other without a check against the
list on the ticket.

### The activity of a session

The shared layer reports one value for a session, the **activity**:

- **working**: a turn runs, or background work holds the session, or a wake turn is due;
- **waiting for a person**: a request that blocks the turn waits, or the agent marked background
  work as "needs the person";
- **idle**: none of these.

One module computes the activity from recorded facts, and each caller reads it only there. The
status of a `@tanstack/ai-harness` session is not the activity, because it does not know the
background work of a Harness.

### Background work, the hold, and the wake turn

- **Background work** is work that an agent starts in a turn and that continues after the turn: a
  Subagent, a command, or a Monitor. Each Harness adapter maps its own events into one list.
- A Subagent always holds the session. A command or a Monitor holds it only when the agent marks it
  with a Tool. Thus a dev server does not keep a session _working_.
- The Tool does not block. The agent marks the work as "I wait for this" or as "this needs the
  person", and then it ends its turn.
- The report of the work starts a wake turn. Claude Code starts that turn itself. For Codex and
  Cursor, Cogwork sends the report as a message.
- Codex gets the mark Tool also, which t3code does not have. A prototype must show it first.

### What each system does with the activity

- **The chat** shows it as the status of the thread, and it can send a notification.
- **A Run does not end while the activity is _working_ or _waiting for a person_.** This is the one
  rule that this decision gives the AFK system.

### Nothing forces a result at the end of a turn

An agent must be able to end a turn with no result. So Cogwork does not let a Harness force the
result at the end of a turn.

The direction of the maintainer is that the agent session is primary and the agent uses Tools. The
agent gives the result of a Run with a Tool call.
[#1527](https://github.com/audio-dog/cogwork/issues/1527) and
[#1528](https://github.com/audio-dog/cogwork/issues/1528) design that Tool and the end of a Run.
This decision does not.

### Terms

- **Activity**, **background work** and **wake turn**, as above.
- An **approval request** and an **agent question** go from the agent to the person. They are not
  the **Approval** and the **Question** of a Workflow, which have the opposite direction.
- Do not use "settled" for the activity. A person settles a thread in the sidebar, and **Run
  completion** settles a Run.

## Considered options

- **Turn off background work in each Harness.** Rejected by the maintainer with #1576. It removes
  a feature that t3code has on each Harness.
- **Hold the deadline of the structured output while background work runs** (a proposal in #1572).
  Not possible: the rule is in Claude Code, not in Cogwork.
- **Force the result only on the last turn.** Rejected: Cogwork cannot know which turn is the last
  one.
- **A wait Tool that blocks until the work ends.** Rejected. Each Harness reports the end of its
  background work already, and a tool call that stays open meets the time limit of the Harness for
  a tool call. t3code marks and does not block.
- **Each item of background work holds the session.** Rejected: a dev server does not end.
- **One definition for the chat, and a second one for a Run.** Rejected by **Fix the class, not the
  instance**: #1572 is a defect of the shared layer, and two definitions are two places for it.

## Consequences

- **The Operation result changes its carrier.** The `structuredOutput` value of the Harness
  capability profile, the schema in the Harness request, and the rule that reads the last
  `structured-output.complete` event go when the AFK tickets replace them.
- **A Run can stay open for a long time.** The owner of the Harness process sets the limit
  ([#1698](https://github.com/audio-dog/cogwork/issues/1698)). A Run that is held uses a scheduler
  slot.
- **Events between turns come from the connection to the Harness process,** not from a `chat()`
  call of TanStack AI. The owner of the process must give them to the module that computes the
  activity.
- **When the Harness process ends, its background work is lost.** A chat thread then starts a turn
  that tells the agent. One setting turns this off, and the default is on. The AFK tickets decide
  the same case for a Run.
- **If the Codex prototype fails,** a background command on Codex wakes the agent and does not hold
  the session.
- **#1572 stays open on `main`** until the build replaces the mechanism.
