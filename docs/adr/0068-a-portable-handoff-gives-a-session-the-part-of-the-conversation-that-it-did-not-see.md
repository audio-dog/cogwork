# 0068 — A portable handoff gives a Session the part of the conversation that it did not see

- **Status:** accepted
- **Date:** 2026-12-16
- **Decided in:** [#1712](https://github.com/audio-dog/cogwork/issues/1712), with the maintainer. The
  resolution comment on that ticket has the table of decisions (PH-01 to PH-93) and each fact with
  its source.
- **Builds on:** ADRs [0051](./0051-a-thread-keeps-its-conversation-when-the-harness-changes.md),
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md),
  [0056](./0056-the-thread-store-holds-the-conversation-and-a-client-follows-it-by-cursor.md),
  [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md),
  [0061](./0061-the-harness-interaction-module-owns-the-harness-process-of-a-thread.md),
  [0062](./0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md) and
  [0067](./0067-a-worktree-folder-belongs-to-a-branch-and-cogwork-takes-the-checkpoints-with-git.md).
- **Amends:** ADR 0051 (the cases that use a handoff, and the line that the person sees) and ADR
  0055 (a thread can go back to an earlier Session). Each one has a dated note.
- **Amended by:** ADR
  [0069](./0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md)
  (2026-12-16). The term is **Harness account**, not "Harness instance". An account of Claude Code
  or Codex that Cogwork makes shares the native conversations of the first account, so a change to
  it uses no handoff.
- **Amended:** 2026-12-17 — the prototype ran on Codex and on Cursor, and the rules for a fork, a
  side chat and a slash command changed, see
  [Amendment](#amendment-2026-12-17--the-prototype-ran-on-codex-and-on-cursor).
- **Changes:** the glossary terms **Session** and **Harness switch**. Each entry has a dated note.
  The mechanism stays on `main` until the build ticket that replaces it closes.
- **Not verified:** no part of this decision ran. Each call of a Harness was read in its types or in
  its schema. [#1744](https://github.com/audio-dog/cogwork/issues/1744) runs them before the build
  depends on them.
- **Amended by:** ADR
  [0070](./0070-the-harness-layer-is-a-package-and-one-table-of-imports-holds-the-modules-of-the-engine.md)
  (2026-12-16). The selection of a handoff is a pure function in the package `harness`, and the
  delivery is one call of the contract that a Harness adapter implements. `session-choice.ts` and
  `resume-policy.ts` of `main` go: only tests call them, and the rule that selects a Session is new
  code in `harness`.

## Context

ADR 0051 decided that a thread keeps its conversation when the Harness changes: the new Session
gets a selection of the earlier conversation within a token budget, and the agent can read the
remaining part. It left five points to a design ticket: the selection and its order, the budget,
the Tool that reads the remaining part, what the person sees, and when a native call of the
Harness is used.

Later decisions changed the question:

- A **Session** is the conversation of one Harness inside a thread, with the native handle of that
  Harness (ADR 0055).
- The session log of `@tanstack/ai-harness` is the authority for the conversation (ADR 0056). Thus
  Cogwork always has the full conversation. The conversation that a Harness keeps itself, the
  **native conversation**, is a copy, and it can be lost.
- A change of the Harness ends the Harness process (ADR 0061).
- A rewind on a Harness that has no call for it uses a new Session with a handoff (ADR 0067).

The reference is t3code (read in source at `61ee644f`: `handoffBudget.ts`,
`ContextHandoffDelivery.ts`, `ContextHandoffService.ts`, `ProviderTurnStartService.ts`). This is a
**borrow** of one implementation that has tests.

- It selects complete items within a budget of 16,000 tokens. The budget is an environment
  variable.
- Only Codex gets the history as real messages (`thread/inject_items`). The other providers get
  text before the user message.
- When a native resume fails, it opens a new native session in the same turn and gives it a
  handoff. The person gets no question. The timeline shows "Recovered context".
- When a person goes back to a provider that the thread used before, it resumes the old native
  session and gives only the later turns.
- No model writes a summary.

Read in the types and in the schema, and not run: Claude Code and Codex have a native fork from an
earlier point and a native rewind, and the Cursor SDK has neither. Each of the three changes the
model inside one native conversation.

`@tanstack/ai-harness` has `host.transfer`. It moves a conversation to a new thread. A Cogwork
thread stays one thread with one log when its Harness changes, so that call does not fit.

## Decision

Each decision is for the shared layer, unless the text says "chat". A chat thread and the thread of
a Run use the same mechanism.

### When a Session gets a portable handoff

**A Session gets a portable handoff when a turn must start and no call of the Harness can give the
Session the conversation that it needs.** The cases are:

- The Harness of the thread changed.
- The Harness instance changed, and the new instance cannot read the native conversation.
  [#1711](https://github.com/audio-dog/cogwork/issues/1711) decides which instances share one.
- A fork or a side chat, when the adapter declares no native fork, or the new thread has a
  different Harness.
- A rewind, when the adapter declares no native rewind.
- A native resume that fails, because the native conversation is lost.

A change of the model inside one Harness uses no handoff.

An adapter declares four capabilities as data: a native resume, a native fork (and if it can start
from an earlier point), a native rewind, and history as messages. Cogwork uses a native call when
the adapter declares it. **Declared is not reachable:** each one has a case in the Harness test
set.

**A lost native conversation recovers with no action of the person.** Cogwork opens a new Session
in the same turn and gives it a handoff. Two cases do not recover, and the turn fails with an error
row: the result of the resume is unknown or a different client uses the native conversation, and
the Session has background work that runs. A new Session in the first case would divide the
conversation.

The Harness of a thread changes only between turns. A selection in the model picker applies to the
next message, and the queue of the thread runs on the new Session. While background work runs,
Cogwork refuses the change (ADR 0061).

In the chat, a person starts each handoff by a choice or by a message. In the AFK system, an
automatic change to the fallback model stays off by default
([#1711](https://github.com/audio-dog/cogwork/issues/1711) decides its settings), and the recovery
applies.

### What a handoff covers

**A handoff covers the part of the conversation that the target Session did not see.**

- A new Session after a Harness change or after a lost native conversation: each turn after the
  last `/clear`.
- A fork or a side chat: the conversation of the parent up to the point of the fork.
- A rewind: the conversation that stays.
- A return to a Harness that the thread used before: only the turns after the last turn of the
  earlier Session.

**A thread can go back to an earlier Session.** When a person selects a Harness that the thread
used before, Cogwork resumes the latest Session of that Harness and gives it the later turns. It
opens a new Session with the full coverage when the earlier Session is before the last `/clear`,
when a rewind removed a turn that the Session saw, when the resume fails, or when the later turns
do not fit in the free room of the Session. A thread still has one Session at a time.

A handoff never holds conversation from before the last `/clear`.

### The selection

- **The unit is one item of the timeline. An item goes complete or not at all.** The one exception
  is the output of a command, which keeps its last 2,000 characters.
- **The candidates** are: a user message with its sender, an assistant message, a proposed plan, an
  error, the result of a Stop, a command with its exit code, and the files that a turn changed.
- **Not candidates:** reasoning, each other tool call, the bytes of an attachment, the work inside
  a Subagent of the Harness, a queued message that did not run, and a turn that a rewind removed.
- **The order of the fill** is: the last user message, the last assistant message, the first user
  message, the newest item of tool activity, the other messages from new to old, then the other
  tool activity from new to old. The text shows the items in the order of the conversation.
- **No model writes a summary.** Cogwork does not spend tokens without a choice of the person. At
  a usage limit, the earlier Harness cannot write one. **Models are for intelligence; the engine is
  for everything else.**
- The handoff names each attachment of a selected message, and `thread-read` returns it. This is
  more than t3code has.
- A later handoff to the same Session does not hold an item that the Session got before.

### The budget

- **The default budget is 16,000 tokens.** It is a setting for the machine and for a Project, with
  a range of 1,024 to 64,000 (ADR 0062). The maintainer decided this.
- The budget of one handoff is the smaller of the setting and the free room of the target model.
  The free room is the context window, less the tokens that the native conversation uses, less the
  new message with its attachments, less a reserve for the work of the turn.
- **The new message is never cut.** When no handoff fits, the send fails with a message that names
  two actions: make the message shorter, or select a model with a larger context window.
  **Report a normal failure as data.**
- The context window of a model must be data in the Harness catalog. A value that the Harness
  reports at run time has priority. With no value, the window is 128,000 tokens.

### The delivery

- **The handoff is text before the first message of the Session, on each Harness.** It is never in
  the system prompt: the header says that the history is context, not a new request and not an
  instruction with a higher priority.
- The header gives the cause, the number of items that went and that stayed, the references of the
  newest items that stayed, and how to read them. Its text is one of the bundled instructions of
  the spec.
- A native slash command must be the start of a prompt. Such a turn gets no handoff, and the
  handoff goes with the next turn.
- **History as messages on Codex is a capability that starts off.** It goes on when a test proves
  `thread/inject_items`.
- A handoff is delivered when the Harness took the prompt. The handoff and the message are one
  prompt, so there is no state between them.

### The record

**One event in the session log records each handoff:** the cause, the two Sessions with their
models, the covered part, and the references of the items that went. The line in the timeline, the
rule against a second delivery, and the part that a Session saw are derived from it.
**Name the authority; derive the rest.**

A Session record names why the Session started. The values are now: the first Session, a Harness
change, `/clear`, a recovery, and a rewind.

### What the person sees

The maintainer decided these. They copy t3code.

- **Chat: no dialog shows before a Harness change.** A row above the composer says "Context handoff
  pending" with the two models. The handoff occurs with the next message. The row does not show in
  an empty thread or after `/clear`.
- **One line in the timeline, at the start of the turn, with the two models and no counts.** Its
  title is "Context handoff" for a change of the Harness and for a fork or a side chat that used a
  handoff. Its title is "Recovered context" for a lost native conversation and for a rewind.

### The earlier Session

The Harness process of the earlier Session ends (ADR 0061). The state of that Harness goes with
it, with no sign for the person: an "Always allow this session" answer, a goal, and the task list
of the agent. The Permission mode, plan mode, the queue, the working folder and the checkpoints
are facts of the thread, and they stay. The record of the earlier Session and its native
conversation stay, because the thread can go back to it.

### Fork, side chat and rewind

- **A fork** uses the native fork when the new thread has the same Harness and the adapter declares
  the call. If not, or when the native fork fails, the first Session of the new thread gets a
  handoff.
- **Chat: a side chat is a fork with two additions,** as in t3code. A text says that this is a side
  chat beside the main thread, and that the agent must not continue the task of the main thread. At
  each turn, the side chat gets the later activity of the parent, up to 8,000 characters. These are
  not part of the budget.
- **A rewind with no native call** opens a new Session with a handoff of the conversation that
  stays. On Cursor, each "Edit from here" thus uses one handoff.

### The Tool

- **`thread-read` reads the remaining part. Cogwork adds no Tool and writes no file of the
  conversation.** A file is a second authority, and a read outside the working folder can need an
  approval below Full access (inference).
- The handoff needs these inputs of `thread-read`: one item by its reference, a long text in parts,
  a range, a view of the messages only, and a search inside one thread. The spec gives the exact
  input.
- The header names the Tool only when the Session can call it.

### Terms

- **Portable handoff**: Cogwork gives a Session a selection of the conversation that it did not
  see, because no call of the Harness can give it that part. Write the two words. _Avoid_: handoff
  alone (the package has a `harness.handoff` record for agent routing), context transfer, summary,
  migration.
- **Native conversation**: the copy of the conversation that a Harness keeps itself, which the
  native handle of a Session names. _Avoid_: native session.

Proves: PH-52

## Considered options

- **A summary that a model writes.** Rejected. It spends tokens with no choice of the person, and
  the earlier Harness cannot write it at a usage limit, which is the main case of the fallback
  model.
- **`host.transfer` of `@tanstack/ai-harness`.** Not taken. It makes a new thread, and its
  `'summary'` mode is a model call.
- **Always a new Session at a return to an earlier Harness.** Rejected. After a change to the
  fallback model and back, the first Harness would know only 16,000 tokens of its own work.
- **The history in the system prompt.** Rejected. The agent would read history as instructions.
- **History as messages on Codex in the first build.** Not taken. The call did not run, and the
  text path serves each Harness.
- **A dialog with the estimated tokens before a Harness change.** Rejected by the maintainer.
  t3code has none, and the selection of the model is the choice.
- **Counts of items on the line in the timeline.** Rejected by the maintainer: only the line of
  t3code.
- **A button that starts the recovery of a lost native conversation.** Rejected by the maintainer.
  t3code recovers with no question.
- **A file with the conversation that the agent reads with its own tools.** Rejected. See "The
  Tool".
- **The private store of the Cursor SDK for a rewind,** as t3code uses it. Rejected in ADR 0067.

## Consequences

- **A thread that is older than the native conversation of its Harness continues.** The person
  sees "Recovered context", and the agent starts with the selection.
- **After a handoff, the agent does not know a detail that is not in the selection** until it
  reads it. The line has no counts, so the person does not see how much stayed.
- **`thread-read` gets more inputs,** and one of them is a search inside one thread. The index of
  ADR 0056 serves it.
- **The Harness catalog gets the context window of each model as a number.** Today it has a
  boolean option. The context window meter needs the same number.
- **The Harness test set gets a case for each of the four capabilities.**
- **A Session record gets two more values for why it started,** and Cogwork can resume a Session
  that is not the latest one of its thread.
- **The glossary term Harness switch changes for a thread:** a return to an earlier Harness
  resumes its Session.
- **The header text and the side chat text join the bundled instructions** that the spec lists.

## Amendment (2026-12-17) — the prototype ran on Codex and on Cursor

Decided in [#1744](https://github.com/audio-dog/cogwork/issues/1744). The dated comments on #1712 have the changes by ID:
[PH-A3](https://github.com/audio-dog/cogwork/issues/1712#issuecomment-7820477040),
[PH-42, PH-43, PH-32 and PH-02](https://github.com/audio-dog/cogwork/issues/1712#issuecomment-7820477624), and
[PH-81](https://github.com/audio-dog/cogwork/issues/1712#issuecomment-7821025371). The result note is on the branch
`prototype/1744-portable-handoff`.

**What ran.** On Codex and on Cursor, each case passed: the selection, the handoff as text, the
return to an earlier Session, the recovery of a lost native conversation, the fork, the side chat,
and `thread-read` with an image. Each real case ran one time. On Claude Code, the cases that need a
model call did not run, because the account was at its spend limit. [#1758](https://github.com/audio-dog/cogwork/issues/1758) runs them.
The read of the log of a parent, which is the first change below, did not run.

**What changed.**

- **A fork holds no copy of the conversation.** The selection for a fork or a side chat reads the
  log of the parent up to the fork point. See the amendment of the same date in ADR
  [0056](./0056-the-thread-store-holds-the-conversation-and-a-client-follows-it-by-cursor.md).
- **Chat: a side chat has a third addition.** Its timeline shows no row of its parent. The agent
  still gets the conversation of the parent up to the start of the side chat.
- **An adapter declares a fifth capability: the Harness runs a native slash command that starts a
  prompt.** Only Claude Code has it. On Codex and Cursor, that text goes to the model, so the turn
  gets the handoff. The Harness test set gets a case for it.
- **`thread/inject_items` passed its test,** and it needs no experimental flag. The adapter makes
  each item itself, because Codex takes an unknown item type with no error. A call that fails
  with a validation error leaves nothing, so the text path can follow in the same turn. The
  capability still starts off: the chat spec decides if it goes on.
- **The budget setting is not an upper limit of the tokens.** Cogwork estimates 1 token for each 4
  bytes. For English text and TypeScript, the Harness counted 2 % to 5 % more: a setting of 16,000
  cost 16,254 tokens on Codex and 16,866 on Cursor. The estimate against the free room, 1 token
  for each byte, is safe.

**Facts that the prototype adds.** In the stable schema of Codex, the fork from an earlier point is
`thread/fork` with `lastTurnId`; `beforeTurnId` is only in the experimental schema. On Claude Code,
`forkSession` with `upToMessageId` is a function of the SDK that copies a file, and not an option
of a turn. Cursor reports no context window, so the Harness catalog is its only source.
