# 0051 — A thread keeps its conversation when the Harness changes

- **Status:** accepted
- **Date:** 2026-12-10
- **Decided in:** [#1523](https://github.com/audio-dog/cogwork/issues/1523), with the maintainer.
- **Amends:** engine ADR
  [0002](../../packages/engine/docs/adr/0002-restart-recovery-resumes-sessions.md) (the part about a
  Harness switch).
- **Builds on:** ADR
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md).
- **Amended by:** ADR
  [0068](./0068-a-portable-handoff-gives-a-session-the-part-of-the-conversation-that-it-did-not-see.md)
  (2026-12-16). It decides the points that this ADR left to a design ticket: the selection, the
  budget, the Tool and the delivery. It adds two cases that use the handoff: a native conversation
  that is lost, and a rewind on a Harness with no call for it. The person sees a row above the
  composer before the change, and one line in the timeline. A thread that goes back to an earlier
  Harness resumes the Session of that Harness.
- **Amended by:** ADR
  [0069](./0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md)
  (2026-12-16). It decides the settings of the fallback model: one fallback model for the machine,
  "Continue on (model)" in a chat thread that stops at a limit, and one switch for a Run, which is
  off by default.
- **Changes:** the glossary term **Harness switch** (`packages/engine/GLOSSARY-runs.md`). The entry
  has a dated note. The mechanism stays on `main` until the build ticket that replaces it closes.

## Context

Today a **Harness switch** starts a new Session with the full Operating instructions. It keeps the
worktree, the branch, the code and the records, and it discards the conversation. Engine ADR 0002
rejects "transcript or handle migration between harnesses". That decision was correct for a Run
that a Trigger starts: the Run gets its context from the Work item, not from a conversation.

In a chat, the conversation is the context. t3code has a **portable handoff**
(`.repos/t3code/docs/user/portable-handoffs.md`, read in docs;
`.repos/t3code/packages/provider-core/src/server/handoffBudget.ts`, read in source). When the
provider of a thread changes, or a fork or a restart cannot continue the native session, t3code
gives the new session a selection of the earlier conversation within a token budget. The
conversation goes in before the tool activity, and command output is cut. The agent can read the
remaining part with a tool.

Three features that the maintainer put in the chat spec need this:

- **Change the Harness in a thread** (MO-02).
- **Fork from a response** (TH-28) and **side chat** (TH-27) on Cursor. The Cursor SDK has no native
  fork (read in source, `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`). The map
  rule says that Cogwork does not remove a feature that t3code has on a Harness.
- **The fallback model** (PJ-17), when the fallback is on a different Harness.

## Decision

**When the Harness of a thread changes, the new Session gets a selection of the earlier
conversation.** The same mechanism serves a fork and a side chat on a Harness that has no native
fork.

- The selection has a token budget. The person sees a line in the timeline that says where the
  handoff happened.
- The agent can read the earlier part of the thread on demand.
- A native resume or a native fork is used when the Harness has one. The handoff is for the cases
  where it does not.

## Consequences

- The rule "only conversation continuity is discarded" no longer applies to a thread.
  [Grill: the conversation model](https://github.com/audio-dog/cogwork/issues/1525) decides if a Run
  that a Trigger starts is a thread, and thus if the rule stays for any case.
- A handoff costs tokens: the new Session reads the selection again. The spending rule of #1523
  applies. A person starts a handoff by a choice (a model change, a fork, "Continue on the fallback
  model"). An automatic change to the fallback model is off by default.
- The conversation must be stored in a form that does not depend on one Harness.
  [Grill: storage and streaming of the conversation](https://github.com/audio-dog/cogwork/issues/1529)
  decides that form.
- A design ticket on the map decides the selection, the budget, and the Tool that reads the earlier
  part.
