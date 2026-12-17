# 0055 — A thread is the conversation, and a Run is a record of unattended work

- **Status:** accepted
- **Date:** 2026-12-10
- **Decided in:** [#1525](https://github.com/audio-dog/cogwork/issues/1525), with the maintainer. The
  resolution comment on that ticket has the table of decisions (CM-01 to CM-52) and each fact with
  its source.
- **Builds on:** ADRs
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md),
  [0051](./0051-a-thread-keeps-its-conversation-when-the-harness-changes.md) and
  [0053](./0053-the-end-of-a-turn-is-not-the-end-of-the-work.md).
- **Amends:** ADR [0036](./0036-every-work-item-is-coordinated-in-the-control-store.md) and engine ADR
  [0002](../../packages/engine/docs/adr/0002-restart-recovery-resumes-sessions.md) (what a daemon
  restart does to a Run), and ADR 0053 in one word (the activity is a value of a thread). Each one
  has a dated note.
- **Amended by:** ADR
  [0056](./0056-the-thread-store-holds-the-conversation-and-a-client-follows-it-by-cursor.md)
  (2026-12-14). A turn can have more than one operation of the package, and the id of the turn is
  the id of the first one. Cogwork reads the facts of a turn from the events that the package
  documents as its wire protocol.
- **Amended by:** ADR
  [0065](./0065-a-run-ends-with-one-value-of-a-closed-set-and-one-limit-stops-a-loop.md)
  (2026-12-15). A Run has four ends: done, not done, failed with a cause, and cancelled. A Run ends
  as failed after 3 continuations in a row, which is the count of ADR 0061, and a daemon restart is
  one cause of a continuation. ADR
  [0063](./0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md) removes the
  **Lineage** and the **Hop** of coordination.
- **Amended by:** ADR
  [0067](./0067-a-worktree-folder-belongs-to-a-branch-and-cogwork-takes-the-checkpoints-with-git.md)
  (2026-12-15). It answers the open point of this ADR: a chat thread takes no Branch lease. The
  thread of a Run and a chat thread can point at one worktree folder, and Cogwork does not keep a
  Run and a chat turn apart. Worktree cleanup never deletes a branch, so a person can continue the
  thread of a Run after cleanup removed its folder.
- **Amended by:** ADR
  [0068](./0068-a-portable-handoff-gives-a-session-the-part-of-the-conversation-that-it-did-not-see.md)
  (2026-12-16). A thread still has one Session at a time, but it does not always get a new one when
  the Harness changes: it can go back to an earlier Session of that Harness. A Session record has
  two more values for why the Session started: a recovery of a lost native conversation, and a
  rewind.
- **Amended by:** ADR
  [0056](./0056-the-thread-store-holds-the-conversation-and-a-client-follows-it-by-cursor.md#amendment-2026-12-17--a-fork-reads-the-log-of-its-parent)
  (2026-12-17). A fork holds no copy of the conversation: it reads the log of its parent. The
  Thread lineage of a fork thus also holds the fork point, which is one position in the log of the
  parent.
- **Changes:** the glossary terms **Run**, **Run ledger**, **Session**, **Interrupted / crashed**,
  **Lineage** and **Replacement Run**. Each entry has a dated note. The mechanism stays on `main`
  until the build ticket that replaces it closes.

## Context

On `main`, a **Run** is one execution of one Run plan by one Harness, and a **Session** groups the
Runs of one conversation. Only a Trigger starts a Run. The rework adds the chat, where a person
drives a conversation that has no end (ADR 0053). The map of the rework had the direction "a
Workflow Run and a chat thread are probably one thing", and it gave the decision to this ticket.

Four models were possible:

- **A. The Run is the thread.** One record, and its starter is a field.
- **B. The Run is a record over a thread.** It can cover more than one turn.
- **C. The run is the turn.** Each message makes one run in a thread.
- **D. The Run is the primary record,** and the conversation is its log. This is `main`.

The prior art (read in source or in docs on the date of this decision):

- t3code at `61ee644f` uses C and B together. `OrchestrationV2Run` is one record for each user
  message. A scheduled task has no run record: it sends a prompt to a thread. `WorkflowRun` is a
  separate record with a status and a result, and each agent step points at a regular thread.
- opencode at `1de8c049` uses A with no run record. The `automation` table keeps only the outcome of
  the last run.
- `@tanstack/ai-harness` 0.8.0 uses C: "One run of a session: a chat turn, an agent run, or a
  command". `@ag-ui/core` 1.0.0 and LangSmith Agent Server have a thread and a run in the same way.
- The log store prototype of [#1522](https://github.com/audio-dog/cogwork/issues/1522) found that
  the id, the start, the status, the end, the model and the tokens of such a run are a fold of four
  record types of the session log, and that the package does not know the Work item, the Workflow
  or the Claim.

## Decision

### Three layers

- A **thread** is the durable conversation with an agent and its work history. It has no end.
  "Thread" is the word that a person sees.
- A **turn** is one message to the agent and the work of the agent until it stops. It is what
  `@tanstack/ai-harness` names a run, and the id of a turn is the operation id of the package.
- A **Run** is the record of one piece of unattended work that a Trigger started. It has an end and
  a result, and it holds the Claim and the scheduler slot. It points at one or more threads.

The thread and the turn are in the shared layer of ADR 0053. The Run is in the AFK system only.

A **Session** becomes narrower: it is the conversation of one Harness inside a thread, with the
native handle of that Harness. A thread has one Session at a time. It gets a new one when the
Harness changes (ADR 0051) or on `/clear`.

### A Run always has its own thread

- A chat thread has no Run. A message that a Trigger sends to a chat thread (a scheduled task of a
  thread) is only a message, and its sender is the Trigger.
- A thread that an agent starts for a second agent has no Run of its own. Inside a Run, it is one
  of the threads of that Run.
- "This thread belongs to a Run" is derived: a Run points at it. A thread has no "unattended" flag.
  The sender is a fact of each message: a person, a Trigger, or an agent with its thread.

### A person and the thread of a Run

- **After the Run ends,** the thread stays, with its worktree and its conversation. A person can
  continue it. The Run stays ended, and the message takes no Claim.
- **While the Run is active,** a message of a person goes to the agent by the rules of the shared
  layer, and the Run continues.
- **A Stop** stops all work of the thread, and the Run ends as cancelled. Cogwork does not start
  that work again without a person.
  [#1528](https://github.com/audio-dog/cogwork/issues/1528) decides the mechanism.

### A daemon restart

A Run continues in its thread after a daemon restart: the turn continues with a continuation
message on the Session of the Harness. After three restarts in a row, the Run ends as failed. The
**Replacement Run** goes. The chat setting that stops a thread from continuing after a restart does
not apply to a Run.

### One authority for each fact

| Fact                                                                                | Authority                                       |
| ----------------------------------------------------------------------------------- | ----------------------------------------------- |
| The conversation, and the id, start, status, end, model and tokens of a turn        | The session log of `@tanstack/ai-harness`       |
| The thread: title, Project, Thread lineage, sidebar state, links                    | One thread record that Cogwork owns             |
| The native conversation of a Harness                                                | The Harness. A Session record holds the handle. |
| The activity of a thread                                                            | Derived (ADR 0053)                              |
| A Run: the Workflow, the Trigger event, the Work item, its threads, its end, result | One Run record in the Control store             |
| The tokens and the model of a Run, and whether it works or waits                    | Derived from its threads                        |
| The Claim                                                                           | Coordination in the Control store (ADR 0036)    |

The thread record is the same row as the thread index entry of the package, because Cogwork owns
that table. [#1529](https://github.com/audio-dog/cogwork/issues/1529) decides the columns.

### Thread lineage

A thread has at most one parent, with a relation: fork, side chat, or Subagent. A Subagent thread
is delegated (it has a composer) or started by the Harness (a person can only read it). The
relation is a fact of the Cogwork thread record. This is **Thread lineage**. The **Lineage** of
coordination is a different thing, and it keeps its name until #1528 decides if it stays.

### A link is information

A link from a Work item or a pull request to a thread is information only. It takes no Claim, and
no Trigger reads it. Only a Run holds a Claim.

## Considered options

- **Model A.** Rejected. A chat thread has no end, and a Run has an end, a result and a Claim, so a
  thread would have fields that are empty for each chat. A Run with more than one thread has no
  place in it.
- **Model C alone, with the result on the turn.** Rejected. The end of a turn is not the end of the
  work (ADR 0053), so the unit of unattended work is a chain of turns, and the Claim has no single
  holder. t3code shows the cost: three "continuation of" fields on its run, and a wait that returns
  a result "which a later turn may submit".
- **Model D.** Rejected. A chat is then a Run with no end, which contradicts ADR 0048 and ADR 0051.
- **Each Trigger event makes a Run, also in a chat thread.** Rejected by the maintainer as more
  than the feature needs. A chat thread would get the rules of a Run: a Stop there would cancel a
  Run. The thread already shows the history of its scheduled messages.
- **A link from a Work item to a chat thread stops a Trigger.** Not now. A link is easy to forget,
  and then a Work item waits with no visible reason. The maintainer wants it as a later feature.
- **One restart setting for a thread and for a Run,** as t3code has. Rejected. A Run that does not
  continue keeps its Claim with no work, or it ends and its Trigger starts it again from the start.

## Consequences

- **The Run ledger loses its facts of a turn.** No Cogwork table is a second authority for them. A
  reader of the log can depend only on the fields that the package guide names. The status and the
  tokens are not among them, so #1529 must decide how Cogwork reads them.
- **Mechanisms that go with the build:** the Replacement Run, the rule that a Run left `running` is
  marked `crashed` and admitted again, and the choice of a Session at the admission of a Run.
- **The Claim must be able to name a holder that is not a Run.** The Coordination interface takes a
  Work item and a Claim, and it does not know a Run. But a Claim names an Operation, which only a
  Workflow has. The build keeps the holder as data, so that a chat thread can hold a Work item
  later through the same interface. No seam is added for it now.
- **A delegated thread is a root thread of the package.** The package does not open a thread whose
  index entry has a `parentThreadId` (read in source, not run). Thus Cogwork holds the Thread
  lineage in its own field. A small test must prove this before the build depends on it.
- **A person and a Run can work on the same branch.**
  [#1530](https://github.com/audio-dog/cogwork/issues/1530) decides if a chat thread takes the
  Branch lease.
- **Where the thread of a Run shows** is for the layout prototype
  ([#1535](https://github.com/audio-dog/cogwork/issues/1535)). The direction: the sidebar holds the
  threads in which a person took part.
- **Words.** "Workflow Run" is no longer a separate term. The "operation" and the "session" of the
  package are not Cogwork terms: write the package name with them. **Run activity**, **Activity
  tab** and **Activity session** need a new name or go, because the activity now means _working_,
  _waiting for a person_ or _idle_.
