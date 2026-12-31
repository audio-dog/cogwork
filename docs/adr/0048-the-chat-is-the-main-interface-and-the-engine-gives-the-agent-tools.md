# 0048 — The chat is the main interface, and the Engine gives the agent Tools

- **Status:** accepted
- **Date:** 2026-12-09
- **Decided in:** the charting session of the wayfinder map
  [#1510](https://github.com/audio-dog/cogwork/issues/1510), and
  [#1511](https://github.com/audio-dog/cogwork/issues/1511), with the maintainer.
- **Builds on:** the pilot of ADR
  [0045](./0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md) and ADR
  [0047](./0047-an-agent-reads-and-writes-work-item-relations-with-a-tool.md).
- **Amends:** ADR [0007](./0007-autonomous-with-override-triage-self-halts.md),
  [0016](./0016-one-management-contract-for-the-app-and-the-cli.md),
  [0030](./0030-work-context-carries-the-work-item-prose.md),
  [0035](./0035-freeze-output-actions-before-writing.md),
  [0042](./0042-an-mcp-server-reaches-a-run-only-through-its-read-tools.md), and engine ADR
  [0005](../../packages/engine/docs/adr/0005-mcp-skills-engine-assembles-harness-runner-renders.md),
  [0006](../../packages/engine/docs/adr/0006-first-party-runtime-behind-the-harness-seam.md),
  [0010](../../packages/engine/docs/adr/0010-codex-cli-is-an-external-harness.md),
  [0019](../../packages/engine/docs/adr/0019-full-runs-act-on-github-with-the-connection-token.md).
  Each one has a dated note. The mechanisms that they describe stay on `main` until the ticket that
  replaces a mechanism closes.
- **Amended by:** ADR [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md)
  (2026-12-14). Decision 3 gets a narrower meaning: what the Engine does after a Run becomes work
  that the agent does during the Run. The agent uses a general tool first (`gh`, or the MCP server
  of the vendor), and a Cogwork Tool only for what Cogwork alone can do or know.
- **Note (2026-12-28), the name "mission control":** the name leaves `README.md`,
  `GLOSSARY-MAP.md` and `apps/desktop/GLOSSARY.md` with the ticket that makes the chat the home
  screen ([#3612](https://github.com/audio-dog/cogwork/issues/3612)). They then say "the desktop
  app". Before that ticket, the three documents do not change. An ADR and an old spec keep the
  name, because they are records.

## Context

The written direction had three parts that this decision changes.

- **The order.** `docs/agents/product.md` put chat, steer and queue, and approvals during a Run
  after mission control and the owned runtime ("Interactive sessions follow the runtime"). Engine
  ADR 0006 made the first-party runner the default path and a Harness session second-class.
- **The rule.** The technical disposition said "The engine constrains the model": the deterministic
  layer decides, checks, and disposes, whatever the model returns. The Customizable Workflows spec
  made it a standing constraint: "Agents never write to a shared system. Every write is an
  engine-owned output action."
- **The home screen.** The desktop glossary said that the Feed "stays mission-control; there is no
  chat-first home".

The maintainer gave the reason for the change in the charting session. Cogwork started from the
hypothesis that an agent is more accurate when the system gives it the right context and the right
constraints at the right time. Current models do not need the constraints, and the constraints
stopped work that the agent could complete.

The evidence partly supports this (read in docs: the
[research note](https://github.com/audio-dog/cogwork/blob/research/runs-stopped-by-restrictions/docs/research/runs-stopped-by-cogwork-restrictions.md)
of [#1517](https://github.com/audio-dog/cogwork/issues/1517)). Of 947 Runs that have Run events, 503
met a restriction. 18 Runs stopped because of it, and about 145 more did less than the brief asked
and reported success. The cause in almost every case is the sandbox. The kept push, the deny list,
the hard-deny rules, and the MCP read-only rule stopped no useful work and no harmful action.

The pilot on `main` gives evidence for the second part. ADR 0045 and ADR 0047 each found the same
failure: the Engine decided before the Run or wrote after the Run, the decision went stale or the
write failed, and nothing in the Run could see it or correct it. Each one moved the step to a Tool
that the agent calls during the Run.

The product reference is t3code. It has 282 user-facing features, and Cogwork has nothing for 180
of them because it has no conversation surface (read in docs: the
[inventory](https://github.com/audio-dog/cogwork/blob/research/t3code-feature-inventory/docs/research/t3code-feature-inventory.md)
of [#1515](https://github.com/audio-dog/cogwork/issues/1515)).

## Decision

**1. The chat is the main interface of the desktop app.** A person talks to Claude Code, Codex, or
Cursor in a thread, on every Workspace. The chat runs on the external Harnesses. It does not wait
for the owned runtime.

**2. The Engine gives the agent Tools. It does not constrain the model.** The Engine gives the
agent reliable Tools and shows the person what the agent can do. It does not withhold work that the
agent can complete. The heuristic "The engine constrains the model" leaves the technical
disposition. "The engine computes; the agent decides; Tools act" replaces it.

**3. An outcome is a Tool.** What the Engine does today after a Run becomes a Tool that the agent
calls during the Run. The Tool keeps the deterministic result for the usual case. When the Tool
fails, the failure is in the agent's session, and the agent can correct it.

**4. A Workflow is a Trigger that starts an agent with instructions and Tools.** A person, or the
chat agent, writes a Workflow in a chat-like editor.

**5. Agents direct agents through Tools.** An agent can start another thread, send it a message,
and read its result.

**6. Cogwork exposes what it can do as Tools.** A person can control Cogwork through the chat, and
the chat agent can create and edit a Workflow.

**7. Any system can be rewritten or deleted.** Nothing is released. The rework keeps no code for
compatibility and no migration code. The ticket that replaces a system deletes it.

**8. t3code is the product reference for the chat:** the feature set, the behaviour, the UI, and
code ideas. The feature set is the part of t3code that the maintainer chooses. When t3code has a
feature on a Harness, Cogwork does not remove that feature for that Harness. TanStack AI stays the
machinery, and `@tanstack/ai-harness` is the intended layer above the Harness adapters. Codex moves
to `codex app-server`.

### What does not change

- **The identity.** Cogwork is a productivity assistant for a software engineer. The chat and
  Workflows are its capabilities. A Workflow can act on work that is not code, and no design may
  assume that a Trigger is a tracker poll or that a Work item is an issue.
- **The audience.** Cogwork is built for software engineers, and the ambition to reach non-coders
  stays as it is written.
- **The north star.** A meeting to a pull request with no human in the middle. It is the capstone
  of Workflows.
- **The proactive layer.** It stays a later capability: Workflows that a real-world source starts,
  meetings first.
- **The owned runtime.** It stays a later capability behind the Harness seam. The rule that a
  direct model call of the app goes through the owned provider layer stands.
- **The job of mission control.** The name leaves the direction. The app continues to show the
  agents that work with no person, and a person acts on the decisions that a Workflow cannot make
  alone.
- **Coordination stays in the Engine.** The Claim, the branch lease, and the request budget are
  facts that one agent cannot see (ADR 0045).
- **The data location.** `~/.cogwork` and one Control store (ADR
  [0015](./0015-one-control-store-with-engine-owned-migrations.md)).

### Not decided here

Each of these has an owner. A document that describes the current mechanism stays until its owner
closes.

| Question                                                                      | Owner                                                     |
| ----------------------------------------------------------------------------- | --------------------------------------------------------- |
| What an agent may do, the sandbox, and which actions ask the person first     | [#1524](https://github.com/audio-dog/cogwork/issues/1524) |
| The conversation model, and if a Workflow Run and a chat thread are one thing | [#1525](https://github.com/audio-dog/cogwork/issues/1525) |
| How a person and a Harness interact: steer, queue, approvals, questions       | [#1526](https://github.com/audio-dog/cogwork/issues/1526) |
| The Tools, and what replaces Output actions and the Action plan               | [#1527](https://github.com/audio-dog/cogwork/issues/1527) |
| The Workflow model                                                            | [#1528](https://github.com/audio-dog/cogwork/issues/1528) |
| Which current systems are kept, reworked, or deleted                          | [#1532](https://github.com/audio-dog/cogwork/issues/1532) |
| The app layout, and where the Feed and the Attention tab go                   | [#1535](https://github.com/audio-dog/cogwork/issues/1535) |
| The Codex transport on `codex app-server`                                     | [#1520](https://github.com/audio-dog/cogwork/issues/1520) |
| The Cursor transport                                                          | [#1521](https://github.com/audio-dog/cogwork/issues/1521) |

### Out of scope

Hosting and remote access. A mobile app. Multi-user. Pull request review inside the app. Scheduled
runs against the real CLIs. A first-party AI provider is possible in the medium term, and chat with
a model provider directly through the provider runner comes with the owned runtime. Neither is
built now, and no design may block either.

## Considered options

- **Keep chat after mission control and the owned runtime.** Rejected. A Harness can run a
  conversation without the owned runtime. A prototype drove the real Claude Code CLI in one session
  with steer, an approval wait, and a question (read in docs: the
  [result](https://github.com/audio-dog/cogwork/blob/research/tanstack-ai-harness-live-turn/docs/research/tanstack-ai-live-turn-prototype.md)).
- **Keep "the engine constrains the model" and loosen only the sandbox.** Rejected (inference: the
  charting session did not name this option; the research note points to it). The sandbox caused
  the stopped Runs. But the failures of ADR 0045 and ADR 0047 did not come from the sandbox. They
  came from a step that the Engine did where the agent could not see it.
- **Chat with a model provider directly, in this rework.** Rejected for now. The maintainer put it
  outside the current rework as a goal for the medium to long term. The design must not block it.

## Consequences

- **Documents.** `docs/agents/product.md` and the technical disposition state this direction. Each
  ADR in the header has a dated note. The Customizable Workflows spec and the desktop shell spec
  have a banner, and the lines that state a reversed rule are changed. The four narrative parts of
  the `next-phase` snapshot are deleted. The **Feed** entry of the desktop glossary no longer
  refuses a chat home.
- **Documents that describe current code stay.** The glossaries, the specs, and the ADRs describe
  Operations, Output actions, the Tool gate, and the Feed as they are on `main`. The ticket that
  replaces a mechanism changes its documents.
- **The three Harnesses are not equal.** The Cursor driver of t3code has steer, no approvals, and
  no questions. Cogwork accepts a feature that one Harness has and another does not.
- **The agent can do more, and a person must be able to see it.** A guarantee that the Engine made
  by doing the write itself now needs a Tool that enforces it, or a decision in
  [#1524](https://github.com/audio-dog/cogwork/issues/1524) to drop it.
- **A stable branch** keeps a usable Cogwork during the rework. The maintainer makes it.

## Documents outside `docs/`

The `Proves:` line below also names the rows of four documents that are not below `docs/`. Each
document now says:

- **Engine ADR [0005](../../packages/engine/docs/adr/0005-mcp-skills-engine-assembles-harness-runner-renders.md)
  (MCP).** The boundary that it relies on, that writes to a shared system stay with the Engine, is
  reversed. The split stands: the Engine assembles, and the Harness runner renders.
- **Engine ADR [0006](../../packages/engine/docs/adr/0006-first-party-runtime-behind-the-harness-seam.md).**
  The chat runs on the external Harnesses first, and a Harness session is no longer second-class.
  The first-party runner stays a later capability.
- **Engine ADR [0010](../../packages/engine/docs/adr/0010-codex-cli-is-an-external-harness.md).**
  Codex moves to `codex app-server`, the option that the ADR rejected for the first slice.
  [#1520](https://github.com/audio-dog/cogwork/issues/1520) owns the change.
- **The entry Feed of [`GLOSSARY-surfaces.md`](../../apps/desktop/GLOSSARY-surfaces.md)** in
  `apps/desktop`. The entry no longer refuses a chat home. It is provisional: the chat becomes the
  main interface, and [#1535](https://github.com/audio-dog/cogwork/issues/1535) decides where the
  Feed goes.

Proves: PD-03, PD-08, PD-09, PD-10, PD-14, AS-7901
