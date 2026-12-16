# The Harness events that the timeline needs: Codex, detail for TL-9 to PL-04

Part of [the Codex part](./harness-events-for-timeline-codex.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## Detail for each feature

### TL-9: Codex took a message

- The item is `{"type":"userMessage","id":"<uuid>","clientId":"<id or null>","content":[...]}`.
  `clientId` is the `clientUserMessageId` of `turn/steer` or of `turn/start`
  [S, `P/v2/item.rs:325-329`, `P/v2/turn.rs:334`, `P/v2/turn.rs:188`]. In the log of a steer,
  `item/started` has `"type":"userMessage","id":"01a25cf3-9272-...","clientId":"229fbc3f-..."`,
  and `content` has one part with `"type":"text"`, the text of the steer and `"text_elements":[]`.
  Then `item/completed` has the same item [R log, `LOG/cogwork-turn-steer.log`]. The first message
  of a turn has `"clientId":null` when the client sends no id [R log].
- The response of `turn/steer` comes first, and means only "in the queue of the turn". In one run
  it came 9 s before the item [R, the earlier note].
- The translator has no event for a user message. The probe uses the item to settle the delivery
  of the steer [S, `PR:747-756`]. t3code does the same [S, `T3:2743-2751`, `T3:6192-6194`].
- The state "waiting to be read" before this item comes from the `harness.*` layer. The adapter
  adds the fact "Codex took it", with the item id, as a `CUSTOM` chunk at that point of the stream.

### TL-10: a message through an MCP tool

- **The start.** `item/started` with `mcpToolCall` has the complete `arguments`
  [S, `P/v2/item.rs:425-447`]. The arguments do not come as deltas: no notification has them.
- **When.** `item/started` comes before the approval request and before the MCP server gets the
  call. In a log: `item/started` at 6 s, the request `mcpServer/elicitation/request` at 6 s, the
  answer at 9 s, `item/completed` at 9 s, and the host got the call only after the answer
  [R log, `LOG/cogwork-turn-tool-approval.log`], [R, the earlier note, case 15]. So the client
  sees the text of `send_to_user` when the model completes the call, not while the model writes it.
- **The result.** `item/completed` has `result.content`, `result.structuredContent` and
  `error.message`.
- **Progress.** `item/mcpToolCall/progress` (`itemId`, `message`) is in the protocol
  [S, `P/v2/mcp.rs:360-365`]. No code of the server sends it [S].
- **The translator** makes the four tool chunks. The name of a Cogwork Tool is the tool name, when
  the MCP server has the name `tanstack` [S, `TR:37-44`]. So this row needs `nothing`.
- **A native tool does the same thing.** Codex has the tool `send_message_to_user_async`: "Send a
  concise message that needs the user's attention during ongoing work. The tool returns
  immediately without ending the turn" [S, `CORE/tools/handlers/send_message_to_user_async.rs:46`].
  It makes an `agentMessage` item with `phase: final_answer` and `delivery: "async"`
  [S, the same file, lines 87-90]. The feature `send_message_to_user_async` is "under development"
  and off [S, `CX/features/src/lib.rs:2296-2301`]. The translator shows such a message as assistant
  text. Cogwork does not need it for `send_to_user`.

### TL-11 and US-08: errors and limits

- **`error`** has `error`, `willRetry`, `threadId`, `turnId` [S, `P/v2/notification.rs:62-69`].
  `error.message`, `error.codexErrorInfo`, `error.additionalDetails`
  [S, `P/v2/thread_data.rs:453-461`].
  - `willRetry: true`: a stream error. "they are intermediate error states for retries"
    [S, `AS/bespoke_event_handling.rs:1051-1068`]. The turn continues.
  - `willRetry: false`: the server keeps the error as the last error of the turn
    [S, `AS/bespoke_event_handling.rs:1032-1050`, `:1648-1664`]. Then `turn/completed` has
    `status: "failed"` and the same error in `turn.error` [S, `:1545-1548`].
- **The error kinds** (`codexErrorInfo`): `contextWindowExceeded`, `sessionBudgetExceeded`,
  `usageLimitExceeded`, `apiKeySpendLimitExceeded`, `projectSpendLimitExceeded`,
  `organizationSpendLimitExceeded`, `rateLimitExceeded`, `flexUnavailable`, `serverOverloaded`,
  `modelNotFound`, `policyCapacityUnavailable`, `inferenceHookDenied`, `cyberPolicy`, `bioPolicy`,
  `misalignmentPolicyViolation`, `tooManyDenials`, `internalServerError`, `unauthorized`,
  `badRequest`, `threadRollbackFailed`, `sandboxError`, `other`, and five objects:
  `httpConnectionFailed`, `responseStreamConnectionFailed`, `responseStreamDisconnected`,
  `responseTooManyFailedAttempts` (each with `httpStatusCode`), `activeTurnNotSteerable` (with
  `turnKind`) [S, `P/v2/shared.rs:76-137`], [R schema].
- **A limit stop.** The core error for a usage limit becomes `usageLimitExceeded`
  [S, `CX/protocol/src/error.rs:601-603`]. The error has no field for the window or the reset
  time: they are in the message text only [S, `CX/protocol/src/error.rs:869-900`].
- **The limits.** `account/rateLimits/updated` has `rateLimits`
  [S, `P/v2/account.rs:821-823`]: `limitId`, `limitName`, `primary`, `secondary`, `credits`,
  `planType`, `rateLimitReachedType`, and three more [S, `P/v2/account.rs:828-841`]. A window has
  `usedPercent`, `windowDurationMins` and `resetsAt` [S, `P/v2/account.rs:916-922`]. `resetsAt` is
  a Unix time in seconds [S, `CX/protocol/src/protocol.rs:2759-2761`]. It is "a sparse rolling
  rate-limit update": the client merges it into the last result of the request
  `account/rateLimits/read` [S, `P/v2/account.rs:816-820`]. The notification came in 87 of the 88
  logs [R log]. The server sends it together with the token usage
  [S, `AS/bespoke_event_handling.rs:1614-1640`].
- **t3code** reads a limit stop from the error kind (`usageLimitExceeded`, `rateLimitExceeded`, or
  HTTP status 429) [S, `T3:1403-1412`]. It takes the reset time from the rate limit snapshot, and
  then from the message text [S, `T3:1462-1474`]. When no snapshot came, it calls
  `account/rateLimits/read` [S, `T3:5703-5721`]. It shows each `willRetry: true` notice as a retry
  row [S, `T3:5996-6073`].
- **The translator** makes `RUN_ERROR` with `message` and `error.message` [S, `TR:450-463`]. A map
  that sends each `error` notification as the `error` event of `codex exec` stops the run at a
  retry notice, because `chat()` stops at the first `RUN_ERROR` [S, `TR:439`, `TR:450`].
- **Cogwork must add.** The adapter makes `RUN_ERROR` itself, with the error kind as `code`. A
  `CUSTOM` chunk has each retry notice, and a `CUSTOM` chunk has the limits with the two windows.

### SH-04: the activity log

- **The start of a command.** `item/started` has `command` and `cwd` [S, `P/v2/item.rs:395-398`].
  A log has `"command":"/bin/zsh -lc 'sleep 47092'","status":"inProgress","exitCode":null`
  [R log, `LOG/cogwork-session-background.log`]. So the command text has the shell before it.
  The approval request of the same command has `cwd` and
  `"commandActions":[{"type":"unknown","command":"sleep 47092"}]` [R log, the same log].
- **The output while the command runs.** `item/commandExecution/outputDelta` has `itemId` and
  `delta` [S, `P/v2/item.rs:1645-1650`]. The delta is text: the server makes it from the bytes with
  a lossy UTF-8 conversion [S, `P/event_mapping.rs:448-457`]. It came in 7 logs [R log]. One delta
  has 8,192 bytes at most, and one call sends 10,000 deltas at most
  [S, `CORE/unified_exec/async_watcher.rs:41`, `CORE/exec.rs:89`].
- **The end.** `item/completed` has `aggregatedOutput`, `exitCode`, `durationMs` and `status`
  [S, `P/v2/item.rs:403-414`]. The log: `"status":"completed","exitCode":0` [R log]. A command
  that a person denied has `"status":"declined","exitCode":null` [R log].
- **Input to a command that runs.** `item/commandExecution/terminalInteraction` has `itemId`,
  `processId` and `stdin` [S, `P/v2/item.rs:1633-1639`].
- **A file change.** Each change has `path`, `kind` and `diff` [S, `P/v2/item.rs:1237-1241`].
  `item/fileChange/patchUpdated` has the changes while the model writes the patch.
- **The turn diff.** `turn/diff/updated` has `threadId`, `turnId` and `diff`: "the latest
  aggregated diff across all file changes in the turn" [S, `P/v2/turn.rs:632-638`]. t3code tells
  the server not to send it (`optOutNotificationMethods: ["turn/diff/updated"]`) [S, `T3:363-367`]:
  it makes the diff itself. Cogwork makes the file diff in the engine also
  [S, the earlier note, "The cost"].
- **For the Git features.** The command text is in `command`, with the shell before it, and the
  parsed commands are in `commandActions[].command`. The full output is in `aggregatedOutput` at
  the end. The file change of a tool call is the `fileChange` item. A file that a shell command
  changes has no `fileChange` item [I, from the earlier note: the agent made a file with a shell
  command, and that was a command approval].
- **The translator** has the command text at the start, and the output and the exit code at the
  end. It has no working folder, no duration, no delta and no diff.

### SH-06: reasoning

- `item/reasoning/summaryTextDelta` has `itemId`, `delta`, `summaryIndex`
  [S, `P/v2/item.rs:1598-1605`]. `item/reasoning/summaryPartAdded` has `itemId` and `summaryIndex`:
  it is the section break [S, `P/v2/item.rs:1610-1616`, `P/event_mapping.rs:405-407`].
  `item/reasoning/textDelta` has `itemId`, `delta`, `contentIndex`: it is the raw content
  [S, `P/v2/item.rs:1621-1628`, `P/event_mapping.rs:396-398`].
- The final item `reasoning` has `summary: string[]` and `content: string[]`
  [S, `P/v2/item.rs:370-376`].
- t3code keeps one part for each `(itemId, summary or content, index)`, adds the deltas, and takes
  the final text of the part from the item [S, `T3:4557-4590`, `T3:5610-5615`]. It does not read
  `summaryPartAdded`: the index is in each delta.
- No reasoning notification came in the 88 logs [R log]. `turn/start` has the fields `effort` and
  `summary` (the reasoning summary setting) [S, `P/v2/turn.rs:285-288`]. The probe set no
  `summary`. This is a possible `adapter: option`. See "Not answered".
- **The translator** makes one reasoning block from `item.completed`, and nothing from
  `item.started` and `item.updated` of a reasoning item [S, `TR:354-387`, `TR:427-432`]. So a map
  cannot make the reasoning stream.
- **Cogwork must add.** The adapter makes `REASONING_START`, `REASONING_MESSAGE_START`,
  `REASONING_MESSAGE_CONTENT` for each delta, and the end chunks, from the notifications. AG-UI
  has these chunks, so this row needs no `CUSTOM` chunk.

### PL-02: the plan card

- In Plan mode Codex writes the proposed plan as an item `plan` with `id` and `text`. The comment
  of the source has the word "EXPERIMENTAL", and says: "The completed plan item is authoritative
  and may not match the concatenation of `PlanDelta` text" [S, `P/v2/item.rs:362-367`]. The stream
  is `item/plan/delta` with `itemId` and `delta` [S, `P/v2/item.rs:1588-1593`].
- Plan mode is the field `collaborationMode` of `turn/start`. The field has the mark
  `#[experimental("turn/start.collaborationMode")]` [S, `P/v2/turn.rs:303-305`]. "Plan mode needs
  `experimentalApi`" [R, the earlier note].
- **t3code** adds the deltas by `itemId` and shows the text as the plan. At `item/completed` it
  replaces the text with `plan.text` [S, `T3:5617-5630`, `T3:6544-6551`, `T3:5258-5293`]. Its
  capability object has `emitsProposedPlan: true` and `planDeltasHaveItemIds: true`
  [S, `T3:423-429`].
- No `item/plan/delta` came in the logs: the Plan mode cases asked a question only [R log].

### PL-04: the task list

- The tool of the agent is `update_plan`. The server sends `turn/plan/updated` with `threadId`,
  `turnId`, `explanation` and `plan[]`. A step has `step` and `status` (`pending`, `inProgress`,
  `completed`) [S, `P/v2/turn.rs:643-665`]. "`update_plan` is a todo/checklist tool; it is not
  related to plan-mode updates" [S, `AS/bespoke_event_handling.rs:1343`].
- Each notification has the full list. t3code: "Each update is a complete snapshot; nothing later
  completes the item" [S, `T3:5632-5653`]. The done count is the count of the steps with
  `completed`.
- **The translator** reads a `todo_list` item of `codex exec` (`items[]` with `text` and
  `completed`) [S, `TY:50-55`]. The probe has no map for `turn/plan/updated`. A map can make such
  an item [I]. Then the translator gives the list only in the `TOOL_CALL_RESULT` of
  `item.completed`, drops each `item.updated`, and has no place for `inProgress` and `explanation`
  [S, `TR:119-120`, `TR:464-465`].
