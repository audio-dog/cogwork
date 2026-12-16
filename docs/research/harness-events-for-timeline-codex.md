# The Harness events that the timeline needs: Codex

Part of [the Harness events that the timeline needs](./harness-events-for-timeline.md).

**[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference

Two kinds of **[R]** are in this note:

- **[R schema]**: the protocol schema that the installed CLI wrote on 2026-12-16
  (`codex app-server generate-json-schema --experimental`, codex-cli 0.178.0). No thread and no
  turn started.
- **[R log]**: a wire log of the probe adapter against the real `codex app-server` (codex-cli
  0.175.0, 2026-12-09). These are the runs of the note `codex-app-server-adapter-proof.md` on the
  branch `research/codex-app-server-adapter`.

No claim in this note has the label [D]: no docs page was necessary.

The terms:

- A **Harness** is an external coding-agent CLI that Cogwork drives. This note is about Codex.
- A **thread** is one conversation with the agent. A **turn** is one message to the agent and the
  work until the agent stops.
- A **steer** is a message that a person sends while a turn runs.
- A **Subagent** is an agent that the agent of a thread starts for a part of the work.
- A **tool** is a tool of the Harness. A **Cogwork Tool** is a tool that Cogwork gives the agent.
- The **timeline** is the list in the chat of what the agent does.
- The **translator** is `translateThreadEvents` of `@tanstack/ai-codex`. It reads the events of
  `codex exec --json` and makes AG-UI chunks.
- The **map** is the code of the probe adapter that turns an app-server notification into a
  `codex exec` event for the translator.

## The files of this part

- [Codex, what the translator reads](./harness-events-for-timeline-codex-translator.md)
- [Codex, the notifications and the server requests](./harness-events-for-timeline-codex-notifications.md)
- [Codex, the table](./harness-events-for-timeline-codex-table.md)
- [Codex, detail for TL-1 to TL-8](./harness-events-for-timeline-codex-detail-tl-1-to-tl-8.md)
- [Codex, detail for TL-9 to PL-04](./harness-events-for-timeline-codex-detail-tl-9-to-pl-04.md)
- [Codex, detail for SA-01 to AQ-06](./harness-events-for-timeline-codex-detail-sa-01-to-aq-06.md)

## Versions and sources

| Source                                                     | Version                                                                                                                                            | Short name in this note                                                                                                                                                                          |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The Codex source, vendored in `.repos/codex`               | Commit `30c23ded92d2` (2026-12-01)                                                                                                                 | `P/` = `.repos/codex/codex-rs/app-server-protocol/src/protocol/`, `AS/` = `.repos/codex/codex-rs/app-server/src/`, `CORE/` = `.repos/codex/codex-rs/core/src/`, `CX/` = `.repos/codex/codex-rs/` |
| The installed CLI                                          | codex-cli 0.178.0                                                                                                                                  | [R schema]                                                                                                                                                                                       |
| The translator, `@tanstack/ai-codex`                       | 1.3.0, `src/stream/translate.ts` (476 lines) and `src/stream/sdk-types.ts` (66 lines)                                                              | `TR:` and `TY:`                                                                                                                                                                                  |
| The probe adapter, `codex-probe-adapter.mjs` (1,022 lines) | Worktree `~/sites/ai.worktrees/live-turn-cogwork-1519`, commit `ec8424dae`, folder `packages/ai-acp/prototype-live-turn/codex/`                    | `PR:`                                                                                                                                                                                            |
| The logs of the probe, folder `out/` beside the probe      | 88 logs with a count of the notifications, codex-cli 0.175.0                                                                                       | [R log], `LOG/`                                                                                                                                                                                  |
| t3code, `.repos/t3code`                                    | Commit `61ee644f16f3` (2026-12-10), `apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts` (10,389 lines)                                   | `T3:`                                                                                                                                                                                            |
| The earlier notes                                          | Branch `origin/research/codex-app-server-adapter`: `codex-app-server-adapter.md`, `-proof.md`, `-wire-and-versions.md`, `-decision.md`, `-cost.md` | "the earlier note"                                                                                                                                                                               |

- **The translator is the same in each copy.** The two installed folders of 1.3.0 and the upstream
  working copy have the same MD5 for `translate.ts` and for `sdk-types.ts` [R]. So no row of this
  note differs between the installed package and the upstream working copy.
- **The schema of 0.178.0 and the vendored source agree** for each item and each field that this
  note names [R schema]. The differences: the schema has one more notification
  (`thread/sample/textDelta`), one more error kind (`gatewaySpendLimitExceeded`) and one more
  field of a turn (`clientTurnId`). The schema does not have the two internal notifications
  `rawResponseItem/completed` and `rawResponse/completed`.
- **The mark "experimental".** The schema with `--experimental` and the schema without it list
  the same notifications and the same items. Only the client requests differ [R schema]. The
  server removes an experimental notification at run time for a client that did not send
  `capabilities.experimentalApi: true` in `initialize` [S, `AS/transport.rs:117-123`]. In five
  logs with `experimentalApi: false`, `thread/settings/updated` and `thread/readState/changed`
  did not come [R log].
- **The README of the app-server** (`CX/app-server/README.md`) has no list of the events in this
  commit. This note uses only its part "Item history anchors" (lines 913-950).
- **A log line of the probe shows only some fields of an item**: `type`, `id`, `clientId`, `text`,
  `phase`, `command`, `server`, `tool`, `status`, `exitCode`, `content`
  [S, `real-codex.mjs:362-372`]. For the other fields the evidence is the source and the schema.

## The map or the adapter

The question: the translator reads `codex exec` events, and the app-server has more facts. How
many of the 22 rows can the map serve?

| Result                                                         | Count | Rows                                                               |
| -------------------------------------------------------------- | ----- | ------------------------------------------------------------------ |
| The map serves the row                                         | 5     | TL-3 (needs nothing), TL-4, TL-5, TL-6, TL-10                      |
| The map serves a part, and the adapter must add the other part | 7     | TL-1, TL-2, TL-8, TL-11, SH-04, SH-06, PL-04                       |
| The translator has no place: the adapter must translate        | 10    | TL-7, TL-9, PL-02, SA-01, SA-06, MO-10, US-08, TC-11, TC-12, AQ-06 |

The map serves 5 of the 22 rows, and 17 rows need the adapter to read the app-server notifications
itself [S]. The data of the 7 "partly" rows is lost before the translator: `codex exec` items have
no `phase`, `cwd`, `diff`, deltas or turn status, so an `upstream` change to the translator cannot
get them back. My view: Cogwork writes the translation from the app-server notifications to AG-UI
chunks itself, and keeps the conventions of the translator (item id as `messageId` and
`toolCallId`, `codex.session-id`, a result for each open tool call), because one translation gives
one order of the chunks and two paths do not.

## Not answered

Only a run on the real CLI can prove these:

- **An `error` notification and a failed turn.** No log has an `error` notification or a
  `turn/completed` with `status: "failed"`. The shapes are [S] and [R schema].
- **A limit stop.** No run reached a usage limit. Which window (`primary` or `secondary`) a stop
  names, and the values of `rateLimitReachedType` in a real stop, are not verified. The model
  provider of the earlier runs was `ramp-router`, not the ChatGPT sign-in.
- **Reasoning.** No reasoning notification came in 88 logs. The cause is probably the model
  provider or the reasoning summary setting [I]. Which setting makes Codex send the summary deltas
  and the raw content deltas is not verified.
- **A plan item and `item/plan/delta`.** No run made a proposed plan.
- **`turn/plan/updated`.** No run called `update_plan`.
- **Subagents.** No run started one. The order of the notifications of a child thread, and the
  approval of a child, are [S] only.
- **A late `item/completed`** of a background command, and the output deltas after the turn.
- **`request_user_input_async` and `send_message_to_user_async`.** No run had the tools. Whether a
  config value can give the tool `request_user_input_async` to a model whose catalog entry does
  not list it: not found. Looked in `CORE/tools/spec_plan.rs` and `CX/features/src/lib.rs`.
- **Goals.** No run set a goal. The cause of `thread/goal/cleared` after `thread/resume` is [I].
- **Compaction.** No run compacted. The token counts before and after are [I].
- **A file change item.** The agent of the earlier runs had no tool that edits a file, so no
  `fileChange` item and no `turn/diff/updated` came.
- **`webSearch`, `imageView`, `imageGeneration`, `dynamicToolCall`.** No run. The content of
  `webSearch.results` has no schema.
- **`thread/settings/updated` after a change of the model or the effort during a thread.**

Not found in source:

- **A notification for MCP tool progress that the server sends.** `item/mcpToolCall/progress` has
  a type and no sender. Looked in `CX/app-server/src` and `CX/core/src`.
- **A reason for an interrupt** in the app-server protocol. Looked in `P/v2/turn.rs`,
  `P/v2/thread_data.rs` and `AS/bespoke_event_handling.rs`.
- **A token count for a compaction.** Looked in `P/v2/item.rs`, `P/v2/thread.rs` and
  `CORE/compact.rs`.
- **A limit of `aggregatedOutput`.** Codex keeps at most 1 MiB of the output of an `exec_command`
  process [S, `CORE/unified_exec/mod.rs:76`]. Whether `aggregatedOutput` of a long command is cut,
  and how, is not verified. The Git features need the full output.

Not examined:

- **The instructions of the model in use.** The file reference form is from the default
  instructions in the source. The model catalog can give other instructions for a model, and the
  catalog of the model provider is not in the vendored source.
- **The `harness.*` session events** of `@tanstack/ai-harness`. The parent note has that layer.
