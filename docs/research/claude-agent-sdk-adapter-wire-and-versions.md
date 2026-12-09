# The wire and the versions

Part of [the Claude Code adapter on the Claude Agent SDK](./claude-agent-sdk-adapter.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The frames that confirm a steer

`raw-sdk.mjs` runs the SDK 0.3.337 against Claude Code 2.1.337 with no TanStack AI code [R, real].

- The `init` frame has a `capabilities` list. It includes `msg_lifecycle_v1`, `interrupt_receipt_v1`
  and `interrupt_cancel_queued_v1`.
- For each user message with a `uuid`, the CLI writes `command_lifecycle` frames with that uuid in
  `command_uuid`. The states that came: `queued`, `started`, `completed`, `cancelled`. The prompt gets
  them too. The `queued` frame of the prompt comes before `init`.
- The time from the start of the process to `started` of the prompt was 2.3 s to 2.9 s in six runs.

| Case                                               | What the CLI wrote                                                                                                                                                                                       |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A steer with `priority: "next"` during a tool call | `queued` at once. `started` right after the tool result. One `result`, and its `user_message_uuids` has the prompt and the steer. Reply `BRAVO`.                                                         |
| A steer after the reply started                    | `queued`. A first `result` that lists only the prompt. Then `started` for the steer, a second `init` frame, the reply `BRAVO`, and a second `result` that lists the steer. One process.                  |
| `cancelAsyncMessage(uuid)` on a steer in the queue | `cancelled` for the steer, and the call returns `true`. The turn continues to `ALPHA`.                                                                                                                   |
| `interrupt()` with a steer in the queue            | The receipt is `{ still_queued: [steer] }`. The turn ends with `result` `error_during_execution`. Then the CLI runs the steer as a turn of its own: reply `BRAVO`. A plain stop does not cancel a steer. |
| `interrupt({ cancelQueued: true })`                | `cancelled` for the steer. The receipt is `{ still_queued: [], cancelled: [steer] }`. When the input then ends, the CLI exits with code 1 and the SDK throws `Claude Code process exited with code 1`.   |

What the SDK does not declare [S, `sdk.d.ts` and `sdk.mjs` of 0.3.337]:

- The `command_lifecycle` frame is not a member of the exported `SDKMessage` type. The text is not in
  `sdk.mjs`: the SDK passes the frame of the CLI on. t3code reads it with `Reflect.get`.
- `cancelAsyncMessage` and the `cancelQueued` option of `interrupt` are on the `Query` object at run
  time. The exported `Query` interface does not have them. t3code calls neither.

Two more facts [R]: a bare name in `allowedTools` makes the SDK print the warning
`CLAUDE_SDK_CAN_USE_TOOL_SHADOWED`, and a `result` with `is_error: true` at the start (no login) makes
the SDK throw `Claude Code returned an error result`.

## The CLI with no SDK

`raw-cli.mjs` starts `claude -p --output-format stream-json --input-format stream-json --verbose` and
writes the input lines itself [R, real, 2.1.337]. The decision on steer delivery lists three points
"to prove with the real CLI". Each one is now proven on the CLI route.

| Point of the steer decision                                          | Result [R]                                                          |
| -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| The CLI accepts an id and a priority on an input line.               | Yes. A line with `uuid` and `priority: "next"` went into the queue. |
| The CLI writes `command_lifecycle` messages in `stream-json` output. | Yes: `queued`, `started`, `completed`, and `cancelled`.             |
| The id that the CLI returns is the one that the caller sent.         | Yes, in `command_uuid` and in `user_message_uuids` of the `result`. |

A line `{"type":"control_request","request_id":"probe-1","request":{"subtype":"cancel_async_message","message_uuid":"…"}}`
removed the steer. The CLI answered with a `control_response` that has `cancelled: true` [R].

So the SDK and a program with no SDK use one wire. The SDK is a client for it. A program with no SDK
writes that client itself [I, from the flags that the SDK gives the CLI and from its types]: the
pairs of `control_request` and `control_response`, the answers to the `can_use_tool` requests of the
CLI (`--permission-prompt-tool=stdio`), the `initialize` request that carries the MCP servers, and
the interrupt. The SDK types declare these requests and do not export them [S]. This note did not
search the CLI documents for them. The SDK overview names one way for a program in another language:
"run the CLI as a subprocess with the `-p` flag and `--output-format json`" [D].

## The SDK package

| Fact           | Value                                                                                                                                                  | Label             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| Version        | 0.3.337, published 2026-12-04. Its `package.json` has `claudeCodeVersion: "2.1.337"`.                                                                  | [S]               |
| Release rate   | 0.3.339, 0.3.340 and 0.3.341 came on 2026-12-07, -08 and -09. The SDK version follows the CLI version.                                                 | [S, npm]          |
| Size           | 5.3 MB. The root entry imports only Node built-ins, so it needs no other package at run time.                                                          | [S], [R]          |
| The CLI binary | Eight optional packages, one for each platform. The one for `darwin-arm64` is 412 MB. An install with `--omit=optional` leaves them out.               | [S, npm], [R]     |
| t3code         | It pins `^0.3.321`, removes the eight binary packages in `pnpm-workspace.yaml`, and starts the CLI of the person through `pathToClaudeCodeExecutable`. | [S]               |
| License        | "© Anthropic PBC. All rights reserved." Use is under the legal agreements of Anthropic.                                                                | [S, `LICENSE.md`] |

## The CLI versions

Cogwork supports `>=2.1.83 <3` [S, `packages/claude-code/src/harness.ts`]. The SDK 0.3.337 does not
give the full behaviour on that range.

| Claude Code                | With the SDK 0.3.337                                                                                                                                                                                      | Label                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 2.1.337                    | All 15 cases.                                                                                                                                                                                             | [R]                                                    |
| 2.1.336                    | Case 1 (steer with the lifecycle frames).                                                                                                                                                                 | [R]                                                    |
| 2.1.334                    | Cases 1 and 3 (steer, approval).                                                                                                                                                                          | [R]                                                    |
| 2.1.326                    | The first version that takes MCP servers over stdin, the default of the SDK. An older CLI "fails at startup".                                                                                             | [S, the comment on `mcpServersDelivery` in `sdk.d.ts`] |
| 2.1.83 with one MCP server | The default delivery fails: `error: unknown option '--await-initialize'`. With `mcpServersDelivery: "argv"` the CLI starts, and the headers of each server are then on the command line.                  | [R]                                                    |
| 2.1.83, no MCP server      | The CLI starts and the handshake completes. The `init` frame has no `capabilities` field, and no lifecycle frame comes. The turn ended with `Not logged in`: this run used an empty configuration folder. | [R]                                                    |
| 2.1.83, source             | `cli.js` has `can_use_tool`, `cancel_async_message` and `priority:"next"`. It does not have `command_lifecycle`, `user_message_uuid` or the interrupt receipt.                                            | [S]                                                    |

When each part came into the SDK types, by a search through 218 versions [S]:

| Part                                                                       | First SDK version | Claude Code |
| -------------------------------------------------------------------------- | ----------------- | ----------- |
| `canUseTool`, `spawnClaudeCodeProcess`, `priority`, `cancel_async_message` | 0.2.83 or earlier | 2.1.83      |
| `user_message_uuid` on a frame                                             | 0.3.193           | 2.1.193     |
| The interrupt receipt (`interrupt_receipt_v1`)                             | 0.3.205           | 2.1.205     |
| `interrupt_cancel_queued_v1`, and the first text about a lifecycle state   | 0.3.219           | 2.1.219     |
| The name `command_lifecycle` in a comment                                  | 0.3.242           | 2.1.242     |
| `user_message_uuids`                                                       | 0.3.259           | 2.1.259     |

The version where the CLI started to write `command_lifecycle` frames is not known. It is after 2.1.83
and not later than 2.1.334 [S, the text is in the binaries 2.1.334, 2.1.336 and 2.1.337].

The other direction also ran: the older SDK 0.3.321 with the newer Claude Code 2.1.337 passed the
steer case with the lifecycle frames [R]. This is the usual state when the CLI updates itself and
Cogwork pins the SDK.

Two facts about Cogwork today [S]:

- The `attribution` setting of the Harness needs Claude Code 2.1.281. An older CLI rejects it "and
  drops every setting in this argument, the sandbox included" (comment in
  `harness-native-arguments.ts`). So the low end of the declared range does not get the native
  Sandbox policy now.
- The capability list of the `init` frame says what a CLI can do. An adapter can read
  `msg_lifecycle_v1` from it, and not compare version numbers.
