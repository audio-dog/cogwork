# Prototype: the portable handoff on each Harness. For the Harness test set and the code structure

A part of [the result note of the prototype](portable-handoff-prototype.md). Labels: **[R]** ran,
**[S]** read in source, **[D]** read in docs, **[I]** inference.

## For the Harness test set

For [Grill: the test set that each Harness must pass](https://github.com/audio-dog/cogwork/issues/1531).
Each case names the script that ran it.

**The four capabilities of PH-02**

1. **A native resume.** After a turn, a new process resumes the native conversation, and the agent
   knows a fact of the earlier turn. `delivery.mjs`, case 9.
2. **A native fork from an earlier point** (Claude Code, Codex). The fork does not know a fact of a
   later turn; a fork of the complete conversation knows it; the parent does not change; a fork
   point that the conversation does not have fails. `codex-native.mjs` and `claude-native.mjs`,
   case 12.
3. **A native rewind** (Claude Code, Codex). Not in this prototype: see
   [Prototype the checkpoint and the rewind](https://github.com/audio-dog/cogwork/issues/1741).
4. **History as messages** (Codex). The agent knows a fact of the items, on a new native
   conversation, after a turn, and after a resume in a new process. A call that fails leaves
   nothing. `codex-native.mjs`, case 6.

**PH-03 and PH-42**

5. **A lost native conversation.** Remove the native conversation; the resume gives the error that
   the adapter maps to "lost"; a new Session with a handoff continues the turn. The exact error
   text is part of the case for Claude Code and Codex, because no code tells it.
6. **An unknown result.** The process ends during the resume: the adapter does not report "lost".
7. **A slash command as the first message** (Claude Code). The command runs as a command with no
   handoff, and the next turn carries the handoff. On a Harness with no such commands, the same
   message goes to the model with the handoff.

**The handoff as text (each Harness)**

8. A turn on a second Harness knows a fact of the first Harness, and it does not do a request that
   is only in the history. `delivery.mjs`, cases 4 and 4b.
9. A return to an earlier Session gets only the later turns. `delivery.mjs`, case 9.
10. A fork with no native fork knows the part before the fork point only. `delivery.mjs`, case 13.
11. A side chat answers, and it does not continue the task of the parent. `delivery.mjs`, case 15.
12. `thread-read` is reachable in each Permission mode: one item, a long item in parts, a range, a
    search, an image. `thread-read.mjs`, cases 16 and 17.

## For the code structure

For [Grill: what the rework deletes, and the target code structure](https://github.com/audio-dog/cogwork/issues/1532),
decision CS-08.

- **The files of the selection,** in the `harness` package, in one module folder (CS-10):
  `handoff-selection.ts` (`selectHandoff`, the candidates, the order), `handoff-budget.ts`
  (`handoffBudgetBytes` and the estimates), and `handoff-text.ts` (the header, the line of an item,
  `withHandoff`, the slash command rule, the text of a side chat). They import only the item type of
  the fold. The prototype has them in one file of 301 lines.
- **Where the delivery lives.** On the text path, no adapter has code for it: `harness` makes the
  prompt, and the adapter gets it in its turn call. An adapter adds two things as data: the
  capability "a slash command is a prompt" (Claude Code), and the capability "history as messages"
  with one call before the turn (Codex).
- **What an adapter must give for the selection:** the path of a changed file relative to the
  working folder (the Cursor SDK gives an absolute path [R]), and the output of a command with its
  exit code.
- **The map from a Harness error to "lost"** is one function in each adapter, next to its resume
  call.

## Results that the ticket did not ask for

1. **The shape of a usage limit on Claude Code** [R]. A `rate_limit_event` message comes first:
   `status: "rejected"`, `rateLimitType: "overage"`, `resetsAt`, `overageDisabledReason`. Then a
   `result` message with `subtype: "success"`, `is_error: true`, `terminal_reason: "api_error"` and
   `api_error_status: 429`. The limit banner (HA-24) can use these fields. `/context` still runs at
   the limit, because it needs no model call.
2. **`thread-read` on Codex needs `readOnlyHint`** (case 16). This applies to each Cogwork Tool that
   only reads. It is a fact for
   [Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730).
3. **A thread that is idle for 30 days on Claude Code loses its native conversation** (case 11), so
   the recovery of PH-03 is a usual event there, not a rare one.
4. **The usage of a Cursor turn is a sum.** The `turn-ended` update holds the tokens of each model
   call of the turn; the `model-call-completed` update holds one call [R]. The context window meter
   (MO-10) needs the last call.
