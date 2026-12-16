# The Harness events that the timeline needs: the layer that each Harness shares

Part of [the Harness events that the timeline needs](./harness-events-for-timeline.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

Date: 2026-12-16. This part is about the events that do not come from a Harness (an external
coding-agent CLI that Cogwork drives). The session of `@tanstack/ai-harness` makes them, in the same
way for Claude, Codex and Cursor. It also says what the fold of the timeline does with a chunk of a
Harness adapter.

## Versions and sources

| Short name | Source                                                                                                                                          | Version                                        |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `H/`       | `packages/engine/node_modules/@tanstack/ai-harness/src/`                                                                                        | 0.8.0, with the Cogwork patch                  |
| `A/`       | `packages/engine/node_modules/@tanstack/ai/src/`                                                                                                | 1.12.0, with the Cogwork patch                 |
| `PATCH`    | `patches/@tanstack__ai-harness@0.8.0.patch`                                                                                                     | `main` at `d027345dc`                          |
| Protocol   | `docs/harness/protocol.md` of the TanStack AI working copy `~/sites/ai.worktrees/live-turn-cogwork-1519`                                        | Commit `ec8424dae`; the same package versions  |
| SS         | [The decisions of "Grill: storage and streaming of the conversation"](https://github.com/audio-dog/cogwork/issues/1529#issuecomment-7717615793) | SS-01 to SS-60, 2026-12-14                     |
| Probe      | [`harness-events-for-timeline-probes/processor-probe.mjs`](./harness-events-for-timeline-probes/processor-probe.mjs)                            | Ran 2026-12-16 on the installed `@tanstack/ai` |

## Who makes an event

An event of the timeline passes four layers.

1. **The Harness** writes its native events.
2. **The Harness adapter of Cogwork** reads them and emits AG-UI chunks. The translator of TanStack
   AI, when one exists, is a function that the adapter calls for a part of this work.
3. **The session of `@tanstack/ai-harness`** publishes each chunk of the adapter to the log, and it
   adds its own events as `CUSTOM` chunks with a name that starts with `harness.`.
4. **The fold** makes the timeline from the log: `StreamProcessor` of `@tanstack/ai` for the AG-UI
   chunks, and a Cogwork reducer for the `harness.*` events and the events of Cogwork (SS-52).

Three facts about layer 3 [S]:

- **The session does not filter the chunks of an adapter by type.** The turn loop calls
  `operation.publish(chunk)` for each chunk (`H/session/turn.ts:1424`). The one exception is a
  `RUN_ERROR` that the session holds for a retry (`H/session/turn.ts:1418-1422`). So a `CUSTOM`
  chunk, a `SUBAGENT_*` chunk and an `ACTIVITY_*` chunk of an adapter go to the log. A `CUSTOM` chunk
  of an adapter in the log and on the feed ran [R, SS-42]. The other two types did not run through a
  session.
- **Each `harness.*` event has a time.** `customEvent` sets `timestamp: Date.now()`
  (`H/session/helpers.ts:516-521`).
- **A thread event has no time of its own.** `SessionEvent` has `cursor`, `threadId`, `operationId`
  and `event` (`H/types.ts:155-165`). The time is the `timestamp` of the AG-UI chunk, when the
  emitter set one. The three translators set `timestamp: now()` on each chunk that they make
  [S, the three Harness parts].

## What the session gives for each Harness

No Harness adapter has to emit an event for a fact in this table.

| Fact                                           | Event and fields                                                                                                                                                                                                                                           | Label                                                                   | Feature                          |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------- |
| A turn starts                                  | `harness.operation.started` with `operationId`, `kind` (`chat`, `agent`, `command`, `compact`), and the time                                                                                                                                               | [S] `H/types.ts:1007-1011`, `H/session/inputs.ts:1504-1513`             | TL-1, the Git checkpoint (GC-41) |
| A turn ends, with the reason                   | `harness.operation.finished` with `operationId` and `status`: `completed`, `failed`, `cancelled`, `interrupted`, and the time                                                                                                                              | [S] `H/types.ts:133-139`, `:1012-1015`, `H/session/inputs.ts:1529-1538` | TL-1, TL-7, GC-41                |
| The duration of a turn                         | The time of the end event minus the time of the start event                                                                                                                                                                                                | [I] from the two rows above                                             | TL-1                             |
| A stop by the person                           | A cancelled turn ends its open text message and sends `RUN_FINISHED` with `outcome: { type: 'cancelled' }`. Then `harness.operation.finished` has `cancelled`                                                                                              | [D] Protocol, "Runs"; [S] `H/session/turn.ts:1830-1857`                 | TL-1, TL-7                       |
| A turn past its time limit                     | `RUN_ERROR` with `code: 'timeout'`                                                                                                                                                                                                                         | [S] `H/session/turn.ts:1843-1849`                                       | TL-11                            |
| A failed turn                                  | `RUN_ERROR` with `message` and `code` (from the adapter), and `harness.input.settled` with `outcome: 'failed'` and `error: { message, code? }`                                                                                                             | [S] `A/types.ts:1816-1840`; [D] Protocol, "Inputs"                      | TL-11                            |
| The session runs the model call again          | `harness.turn.retry` with `retries`, `error: { message, code?, retryAfterMs? }`, `continued`                                                                                                                                                               | [S] `H/types.ts:1047-1052`                                              | TL-11                            |
| The message of the person                      | `harness.input.accepted` with `inputId`, `op` and `message`. The fold adds the message at `harness.input.applied`                                                                                                                                          | [R] SS-52, `fold-probe.mjs` of the storage grill                        | TL-9                             |
| A steer: pending, delivered, not delivered     | Pending: `harness.input.accepted` and `harness.input.queued` with `delivery: 'steer'`. Delivered: `harness.input.applied` with the `operationId` of the turn that runs. Not delivered: `harness.input.settled` with `aborted`, or `harness.input.rejected` | [R] pending and delivered; [S] not delivered (SS-44)                    | TL-9                             |
| The point in the stream where a steer was read | The position of `harness.input.applied` in the log. The session writes it only after the `deliver` call of the adapter resolves                                                                                                                            | [S] `PATCH`, `deliverSteers`                                            | TL-1, TL-9                       |
| Token counts and cost of a model call          | `harness.usage` with `model`, `usage` and `total`. The counts are `promptTokens`, `completionTokens`, `totalTokens`, `cachedTokens`, `cacheWriteTokens`, `cost?`                                                                                           | [S] `H/types.ts:871-887`, `H/usage.ts:4-19`                             | The Usage page                   |
| A fact of Cogwork between turns                | `harness.plugin.event` with `plugin`, `name`, `value`, from `ctx.emit` of one Cogwork plugin                                                                                                                                                               | [R] SS-42                                                               | TL-7 and others                  |
| A new model context, a moved conversation      | `harness.reset` with `inputId` and `note?`; `harness.transferred` with `from` or `to`; `harness.revert` with `messageId`                                                                                                                                   | [S] `H/types.ts:1053-1054`, `:1071-1077`                                | TL-7                             |

Three limits of this layer:

- **The point of a steer is correct only when the adapter resolves `deliver` at the native event**
  that says "the Harness read the steer". The event for each Harness is in the row TL-9 of the main
  table.
- **`harness.usage` has no size of the context window and no usage limit** [S, `H/usage.ts:4-19`].
  For a Harness, the `usage` of one model call is the sum of each model request of the turn. It is
  not the number of tokens that are in the context now. So MO-10 and US-08 need data from each
  adapter.
- **The session writes the start and the end only for an operation that it started.** A turn that a
  Harness starts by itself (a wake turn of Claude, a goal turn of Codex) has no operation until the
  Harness interaction module starts one. See finding HE-05 of the main note.

## What the fold does with a chunk

`StreamProcessor` handles these chunk types (`A/activities/chat/stream/processor.ts:725-880`) [S]:
`RUN_STARTED`, `RUN_FINISHED`, `RUN_ERROR`, `TEXT_MESSAGE_*`, `REASONING_*`,
`REASONING_ENCRYPTED_VALUE`, `TOOL_CALL_*`, `TOOL_CALL_RESULT`, `MESSAGES_SNAPSHOT`,
`SUBAGENT_STARTED`, `SUBAGENT_FINISHED`, `SUBAGENT_ERROR`, `ACTIVITY_SNAPSHOT`, `ACTIVITY_DELTA`, and
`CUSTOM`. "STATE_SNAPSHOT, STATE_DELTA - no special handling needed" (`:875`).

The probe gave these results [R, `processor-probe.mjs`]:

| Input                                                                              | Result                                                                                                                                                       |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Reasoning chunks, text chunks, a tool call                                         | One assistant message with the parts `thinking`, `text`, `tool-call`                                                                                         |
| A `CUSTOM` chunk with a name of Cogwork                                            | **No message changes.** The chunk goes to the `onCustomEvent` callback                                                                                       |
| `SUBAGENT_STARTED` with `subagentRunId`, `name`, `description`, `parentToolCallId` | A part of the type `subagent` on the assistant message, with `status: 'running'`                                                                             |
| Text chunks and tool chunks with the same `subagentRunId`                          | The messages of the Subagent, inside the `subagent` part: one assistant message with `text`, `tool-call`, `tool-result`. They are not in the parent messages |
| `SUBAGENT_FINISHED`                                                                | The part gets `status: 'finished'`                                                                                                                           |
| Two `ACTIVITY_SNAPSHOT` chunks with the same `messageId`                           | One message with the role `activity` and one part. The second chunk replaces the `content`                                                                   |

What this means for the list of events:

- **Each `CUSTOM` chunk needs a case in the Cogwork reducer.** `StreamProcessor` makes a message part
  from three `CUSTOM` names only: `structured-output.start`, `structured-output.complete`,
  `ui-resource` (`A/.../processor.ts:3234-3335`) [S].
- **A Subagent of a Harness needs no `CUSTOM` chunk** for its card and its read-only child thread
  (SA-01). The adapter emits the standard `SUBAGENT_*` chunks, and it puts `subagentRunId` on each
  chunk of the child. The fold then gives a `subagent` part that has the messages of the child
  [R]. No translator of TanStack AI emits these chunks for a Harness [S, the three Harness parts].
- **A list that the Harness sends as a full copy** (the task list of PL-04) fits `ACTIVITY_SNAPSHOT`
  [R]. It also fits a `CUSTOM` chunk. The build decides between the two.

## The names on the feed that are not in the protocol list

The storage grill found four names on the feed that the protocol list does not have:
`harness.command.result` [S], and `interrupts:committed`, `STATE_SNAPSHOT`, `MESSAGES_SNAPSHOT` [R].
No row of this research needs one of them. `harness.command.result` is the result of a command of the
package (`H/session/turn.ts:214`, `:340`), not of a command of a Harness.

## Not answered

- A `SUBAGENT_*` chunk and an `ACTIVITY_*` chunk of an adapter through a real session, in the log and
  on the feed. The code does not filter them [S]. Only a `CUSTOM` chunk ran [R, SS-42].
  [Prototype the thread stream: a real thread in the app window, read by cursor](https://github.com/audio-dog/cogwork/issues/1728)
  can prove it.
- How the log stores many child chunks with `subagentRunId`: the merge of adjacent deltas uses the
  thread, the operation and each field of the chunk but `delta` and `timestamp`
  (`H/log.ts:1621-1632`) [S], so the deltas of two Subagents that run at the same time do not merge
  with each other [I].
