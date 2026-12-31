# Product

What cogwork is, who it is for, where it is, and where it is going.

Read this when a question needs an answer the code cannot give you — during `/triage`, or when
answering in the maintainer's place. `docs/agents/technical-disposition.md` is its sibling and
its complement: **this doc says what the product is; that one says how the maintainer decides.**
Neither restates the other.

## What earns a line here

- **The roadmap-turn test.** If the next three tickets all landed, would this sentence need
  editing? If yes it belongs on a map or a ticket, not here.
- **The cache test.** Could an agent find this by reading the code, a `GLOSSARY.md`, or the issue
  tracker? Then it does not live here. This document caches only what the environment cannot
  tell you: why the thing exists, what it refuses to be, and who it is for.
- **Slice-level status lives on the tracker.** For "is X built yet", read the issue tracker or
  the code. This document will not tell you, and if it appears to, do not believe it.

## What cogwork is

**cogwork is a productivity assistant for a software engineer. Work with coding agents is its
first capability, not its definition.** A person works with an agent in a chat, which is the main
interface of the desktop app. A Workflow lets a Trigger start an agent with no person. The chat and
a Workflow use the same Harnesses and Tools.
([#168](https://github.com/taylorfsteele/cogwork/issues/168); ADR
[0048](../adr/0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md))

**The general loop is sense → classify → schedule → act → record.** An issue tracker with a coding
Harness is its first instance. A Workflow can act on work that is not code. No design may assume
that a Trigger is a tracker poll or that a Work item is an issue. A Slack reply or meeting prep is
a Workflow of the same kind as triage or implement, not a stage added to them.

**The north star is a meeting to a pull request with no human in the middle.** A meeting mentions a
bug. cogwork makes the ticket, triages it, implements it, and opens the pull request. It is the
capstone of Workflows: it shows that the loop closes from end to end. It is not an exit criterion.

## Who it is for

**cogwork is for software engineers.** That is the audience it is built for, and its vocabulary,
surfaces, and defaults may assume it. The maintainer is the first of them and the only one today,
using it daily and dogfooding it — cogwork builds cogwork — so their experience is the entire
feedback loop. They are an instance of the audience, not the definition of it.

**The ambition reaches past coders to casual non-coders.** As the proactive layer lands, the
person being helped is less and less someone who reads a stack trace, and provider login UX and
plain vocabulary get more valuable over time. It is an ambition rather than a current audience:
do not trade an engineer's experience today against a non-coder who does not exist yet, and do
not introduce vocabulary that will have to be unlearned.

**Leave room for the user who is not here yet; build for the one who is.** Architecting or
scaffolding against negative space that a future feature could fill costs little and often
improves the shape of the thing you are building today — the [seams held open](#seams-held-open)
below are that discipline written down. What waits is the feature itself, until someone needs it.

## Where we are

The epoch, not the changelog. Each claim licenses a default answer to a whole class of
questions. For anything finer-grained than this, read the tracker.

**Nothing is publicly released.** A breaking change costs a migration of zero installs. Renaming
a contract, reshaping a schema, or deleting a command is free — do not design around
compatibility that is owed to nobody.

**Any system can be rewritten or deleted.** The rework to the chat and to agent-driven Workflows
can replace each current system. The ticket that replaces a system deletes it. Keep no code for
compatibility with the old design.
(ADR [0048](../adr/0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md))

**cogwork runs single-user and local.** One machine, one person's credentials, no tenancy and no
auth system to uphold. The contracts are nonetheless shaped to survive going remote, which is a
design constraint rather than a feature being built.

**One part of the first hypothesis is retired.** cogwork started from the hypothesis that an agent
is more accurate when the system gives it the right context and the right constraints at the right
time. Current models do not need the constraints, and the constraints stopped work that the agent
could complete.
([research note](https://github.com/audio-dog/cogwork/blob/research/runs-stopped-by-restrictions/docs/research/runs-stopped-by-cogwork-restrictions.md);
ADR [0048](../adr/0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md))

**The written corpus is young and compounding.** Direction, principles, and ADRs are still being
laid down. A question with no written answer is more likely a gap than a fork; that is what the
disposition's line is for.

## Where it is going

Four capabilities. They are deliberately unnumbered — the _order_ they arrive in is the
tracker's business, and phase numbers are the part that goes stale.

**The chat** — the main interface of the desktop app. A person talks to Claude Code, Codex, or
Cursor in a thread, on every Workspace. The feature set is the part of t3code that the maintainer
chooses. cogwork exposes what it can do as Tools, so a person can control cogwork through the chat.
The app also shows the agents that work with no person, and a person acts there on the decisions
that a Workflow cannot make alone. For that unattended work the app informs and offers override; it
does not gate.

**Agent-driven Workflows** — a Trigger starts an agent that has instructions and Tools. What the
engine did after a Run, the agent does during the Run, so the agent sees a failure and can correct
it. The agent uses a general tool first, such as `gh` or the MCP server of a vendor, and a Cogwork
Tool only for what cogwork alone can do or know
(ADR [0057](../adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md)). The person
sees what an agent can do. A person, or the chat agent,
writes a Workflow in a chat-like editor. An agent can start another thread, send it a message, and
read its result, through Tools.

**The owned runtime** — cogwork owns the model loop rather than renting it. A first-party runner
registered _behind_ the existing harness seam, beside the external CLI harnesses rather than
replacing them, with bring-your-own-provider credentials. The chat does not wait for it: the
external Harnesses are the first path, and the owned runtime comes later.

**The proactive layer** — real-world context becomes proposed work, through Workflows that a
real-world source starts. Meetings first, then the rest. The job is to turn what was said into a
work item a Workflow can carry, gated on precision rather than recall: a wrong ticket costs more
trust than a missed one.

## Not now

Each of these is a positive claim about the present. The boundary falls out of it.

**Hosting is a someday, not a now.** Every contract is shaped to survive the daemon going remote
and multi-user; the hosting itself has no owner and no date.

**Chat with a model provider directly is not in the current rework.** The chat runs on the
external Harnesses. Chat through the provider runner comes with the owned runtime, and no design
may block it.

**Pull request review stays on GitHub.** The shipped coding template ends with a person reviewing and
merging there, as does the process used to build Cogwork. Workflow authors choose their human gates;
Cogwork does not enforce one. Branch protection supplies a hard mechanism when wanted. The PR read
model is shaped richly enough to host an in-app panel the day that changes.

**Workspace config is heading for declarative, schema-validated data.** It is executable
TypeScript today. That is a migration with a destination, not the destination.
(ADR [0006](../adr/0006-workspace-config-trends-toward-declarative-data.md))

**A first-party AI provider is possible in the medium term, and nothing builds it now.** Provider
credentials are the user's own, brought to cogwork. No design may block a first-party provider.

**A mobile app is not planned.** The phone and emulator features of t3code are outside the feature
set.

## Seams held open

Named so future work knows the reopen cost. None of this is in scope to build.

**The issue tracker plays two roles** — sensor and work-item identity. Coordination moved to the
Control store for every Work item (ADR [0036](../adr/0036-every-work-item-is-coordinated-in-the-control-store.md)),
so a second machine cannot take over an issue by reading the tracker.

**"Act" generalises to an actuator.** The coding harness is one actuator and the owned provider
layer is another. Nothing may assume that acting means running a harness.

**A knowledge layer — what cogwork knows about you — is deferred.** Meeting ingestion is its seed.

## The product references

**t3code** (`.repos/t3code`; run `pnpm vendor`) is the product model for the chat: the feature set,
the behaviour, and the UI. When t3code has a feature on a Harness, cogwork does not remove that
feature for that Harness. Take its product lessons and its code ideas. TanStack AI stays the
machinery.

**Feldspar** (`~/sites/feldspar`) is the product model for the proactive layer — prepared next
steps over briefings, precision over recall, human-approved plans. Take its product lessons, not
its code.

Reference _implementations_ for technical questions are a different list and live in the technical
disposition. t3code is on both lists.

## Where the reasoning lives

A claim here gists a decision; the decision itself lives in exactly one place.

- `docs/adr/` — system-wide decisions, and the per-package `<context>/docs/adr/` beside them.
- [`docs/spec/next-phase.md`](../spec/next-phase.md) — a superseded snapshot of closed wayfinder
  map [#159](https://github.com/taylorfsteele/cogwork/issues/159). Its **Decision log** table is the
  index from an area to the ticket that holds its full reasoning.
- The issue tracker — every live map and its decision tickets. See
  [`docs/agents/issue-tracker.md`](./issue-tracker.md). The live map of the rework is
  [Wayfinder map: chat-first Cogwork and agent-driven Workflows](https://github.com/audio-dog/cogwork/issues/1510).

Proves: PD-01, PD-15, PD-17, PD-18, PD-19, PD-20, PD-21, PD-22
