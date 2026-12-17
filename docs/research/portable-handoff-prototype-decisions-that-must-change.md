# Prototype: the portable handoff on each Harness. Decisions that must change

A part of [the result note of the prototype](portable-handoff-prototype.md). Labels: **[R]** ran,
**[S]** read in source, **[D]** read in docs, **[I]** inference.

## Decisions that must change

Each one is a dated comment on
[Grill: portable handoff](https://github.com/audio-dog/cogwork/issues/1712).

| ID    | The change                                                                                                                                                                                                                                                        | The reason                                                                                                                                                                                                                                                                                                                                                                                     |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PH-A3 | **Replace it: a fork holds no copy, and it reads the log of its parent.** The maintainer decided this on 2026-12-17: copy the model of t3code. See "PH-A3: the model of t3code" below.                                                                            | `host.fork` copies the messages as one record [R]. The fork has no event of the earlier part: no command with its exit code, no list of changed files, no event of Cogwork (PH-50, SS-42). The selection of PH-20 uses the items of the fold, and the fold reads the feed. `host.fork` also refuses a second harness definition [R], so it cannot serve a fork to a different Harness (PH-80). |
| PH-42 | **The rule applies only to a Harness that runs a slash command as a prompt.** Make it a capability that an adapter declares. Of the three, only Claude Code has it.                                                                                               | On Codex and Cursor, `/compact` at the start of a prompt is text for the model [R]. A turn with no handoff there gives the model a message with no history.                                                                                                                                                                                                                                    |
| PH-43 | **The condition is met: the test passed.** Add two rules: the adapter makes each item itself, because Codex takes an unknown item type with no error; and a call that fails with a validation error leaves nothing, so the text path can follow in the same turn. | Case 6 [R]. The decision to turn the capability on stays with the chat spec: the text path serves each Harness, and a second path adds the state of PH-44 between the call and the turn.                                                                                                                                                                                                       |
| PH-32 | **Correct "on the safe side" for the setting.** 1 token for each 4 bytes is 2 % to 5 % low for English text and TypeScript. The estimate against the free room, 1 token for each byte, is safe.                                                                   | Case 8 [R]: 3.93 and 3.79 bytes for each token. A setting of 16,000 can cost 16,900 tokens.                                                                                                                                                                                                                                                                                                    |
| PH-02 | **Correct two facts.** Codex `thread/fork` has `lastTurnId` in the stable schema; `beforeTurnId` is only in the experimental schema. Claude `forkSession` with `upToMessageId` is a function of the SDK that copies a file, not an option of a turn.              | The schema of Codex CLI 0.178.0 with and without `--experimental` [S]. Case 12 [R].                                                                                                                                                                                                                                                                                                            |

Two more facts, with no change of a decision:

- **PH-30.** In t3code, a setting above 16,000 tokens has no effect: one constant, 64,000, limits the
  setting and the bytes of the text [S, `handoffBudget.ts`]. The prototype follows PH-30 as the
  maintainer decided it: 4 bytes for each token, up to 256,000 bytes.
- **PH-34.** Cursor reports no context window: its usage has only token counts [R]. Codex reports
  `modelContextWindow`, 258,400 for this model [R]. So the Harness catalog is the only source for
  Cursor.

## PH-A3: the model of t3code

What t3code does [S, at `61ee644f`, not run]:

- **A fork is a new thread with a pointer.** The pointer names the parent thread and the run of the
  fork point (`ThreadForkService.ts`). The fork copies no item.
- **The read of the history follows the pointer.** It reads each ancestor up to its fork point, the
  oldest first, and it stops at a `/clear` (`readInheritedHandoffItems` in
  `ContextHandoffService.ts`). The timeline, the handoff of a fork and the search use this read.
- **A deleted thread keeps its content while a fork shows it.** The purge skips a deleted thread
  that a thread that is not deleted shows through a chain of forks. It takes the content when the
  last such fork is deleted (`purgeableThreads` in `ProjectionMaintenance.ts`).
- **A side chat shows no row of its parent.** Its agent gets the conversation of the parent in the
  handoff.

What changes in Cogwork:

| ID           | The change                                                                                                                                                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PH-A3        | Cogwork does not call `host.fork`. The new thread of a fork starts as each other thread. Its timeline, its selection, `thread-read` and its search read the log of the parent up to the fork point, and then its own log. A chain of forks reads each ancestor. |
| SS-40        | The Thread lineage of a fork also holds the fork point: one position in the log of the parent.                                                                                                                                                                  |
| SS-51, SS-52 | The call that reads earlier turns continues in the log of the parent. The fold does not change: it gets the events of the parent up to the fork point, and then the events of the fork [I].                                                                     |
| SS-34        | A search inside a fork includes the part of the parent.                                                                                                                                                                                                         |
| SS-02, SS-03 | When a thread that is not deleted shows the conversation of a removed thread through a chain of forks, Cogwork hides the removed thread and keeps its log and its attachments. Cogwork removes them when the last such fork is deleted.                         |

One part is simpler than in t3code [I]. The log of Cogwork only grows, and Cogwork keeps each record
(SS-06). So one position in the log of the parent fixes the part that the fork shows. t3code stores
the list of the runs that a fork shows, because a later rollback changes the rows of the parent.

Not verified: none of this ran. How a rewind of the parent shows in the part before the fork point
depends on [Prototype the checkpoint and the rewind](https://github.com/audio-dog/cogwork/issues/1741).

The maintainer decided on 2026-12-17, as in t3code: **the timeline of a side chat shows no row of its
parent** (PH-81). The agent of the side chat still gets the conversation of the parent up to the
start of the side chat. So for a side chat, the read of the log of the parent serves the selection
and `thread-read` only. The dated comment:
[the change to PH-81](https://github.com/audio-dog/cogwork/issues/1712#issuecomment-7821025371).
